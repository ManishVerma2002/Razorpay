const express = require('express');
const Razorpay = require('razorpay');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');
const { validateWebhookSignature } = require('razorpay/dist/utils/razorpay-utils');

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Serve static files (index.html, success.html)
app.use(express.static(path.join(__dirname)));

// Razorpay instance (Replace with your keys from Razorpay Dashboard)
const razorpay = new Razorpay({
  key_id: 'rzp_live_RFlfOklgT8lGgg',
  key_secret: 'E12qyBK6dQIwxcVY8bWHg7Bq'
});

// Read orders.json
const readData = () => {
  if (fs.existsSync('orders.json')) {
    const data = fs.readFileSync('orders.json');
    return JSON.parse(data);
  }
  return [];
};

// Write orders.json
const writeData = (data) => {
  fs.writeFileSync('orders.json', JSON.stringify(data, null, 2));
};

// Create Razorpay order
// app.post('/create-order', async (req, res) => {
//   try {
//     const { amount, currency, receipt, notes } = req.body;

//     const options = {
//       amount: amount * 100, // convert to paise
//       currency,
//       receipt,
//       notes,
//     };

//     const order = await razorpay.orders.create(options);

//     // Save to orders.json
//     const orders = readData();
//     orders.push({
//       order_id: order.id,
//       amount: order.amount,
//       currency: order.currency,
//       receipt: order.receipt,
//       status: 'created',
//     });
//     writeData(orders);

//     res.json(order);
//   } catch (error) {
//     console.error(error);
//     res.status(500).send('Error creating order');
//   }
// });

app.post('/create-order', async (req, res) => {
  try {
    const { amount, currency, receipt, notes } = req.body;

    const options = {// Razorpay needs paise
      currency: currency || "INR",
      receipt: receipt || "receipt#1",
      notes: notes || {}
    };

    const order = await razorpay.orders.create(options);
    // save to orders.json
    const orders = readData();
    orders.push({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      receipt: order.receipt,
      status: 'created',
    });
    writeData(orders);

    res.json(order);
  } catch (error) {
    console.error(" Razorpay Error:", error); 
    res.status(500).json({ error: error.message }); 
  }
});


// Verify payment
app.post('/verify-payment', (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  const secret = razorpay.key_secret;
  const body = razorpay_order_id + '|' + razorpay_payment_id;

  try {
    const isValidSignature = validateWebhookSignature(body, razorpay_signature, secret);

    if (isValidSignature) {
      const orders = readData();
      const order = orders.find(o => o.order_id === razorpay_order_id);

      if (order) {
        order.status = 'paid';
        order.payment_id = razorpay_payment_id;
        writeData(orders);
      }

      res.status(200).json({ status: 'ok' });
      console.log(" Payment verification successful");
    } else {
      res.status(400).json({ status: 'verification_failed' });
      console.log(" Payment verification failed");
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ status: 'error', message: 'Error verifying payment' });
  }
});

// Success page
app.get('/payment-success', (req, res) => {
  res.sendFile(path.join(__dirname, 'success.html'));
});

app.listen(port, () => {
  console.log(` Server is running on http://localhost:${port}`);
});
