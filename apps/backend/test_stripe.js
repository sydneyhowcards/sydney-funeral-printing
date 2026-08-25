const Stripe = require('stripe');
const stripe = new Stripe('sk_test_51U22uyHqReVoJ2faXUjzR77TY48b8dbReUmM0l22ZsGnxxYrB197GHPRZjfduNaXDPs0i8y0P8FATcFjQJKNoQ5M003j7e6idq');

async function test() {
  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{
        price_data: {
          currency: 'aud',
          product_data: {
            name: 'Test Design',
            description: 'Test Category',
          },
          unit_amount: 1000,
        },
        quantity: 1,
      }],
      mode: 'payment',
      success_url: 'http://localhost:5000/success',
      cancel_url: 'http://localhost:5000/cancel',
    });
    console.log('SUCCESS:', session.url);
  } catch (err) {
    console.error('ERROR:', err);
  }
}

test();
