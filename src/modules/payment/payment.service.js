import Stripe from 'stripe';
import { ApiError } from '../../utils/ApiError.js';

let cachedKey = null;
let cachedStripe = null;

export function getStripe() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new ApiError(500, 'STRIPE_SECRET_KEY is not configured.');
  }
  if (!cachedStripe || cachedKey !== secretKey) {
    cachedKey = secretKey;
    cachedStripe = new Stripe(secretKey);
  }
  return cachedStripe;
}

function getServerUrl() {
  const raw = process.env.SERVER_URL || `http://localhost:${process.env.PORT || 5000}`;
  return raw.replace(/\/+$/, '');
}

export async function createCheckoutSession(order) {
  const stripe = getStripe();
  const serverUrl = getServerUrl();
  const orderId = order._id.toString();
  const batchId = order.batchId.toString();
  const unitAmount = Math.round(order.totalAmount * 100);

  if (!Number.isFinite(unitAmount) || unitAmount <= 0) {
    throw new ApiError(400, 'Invalid order total amount.');
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    payment_method_types: ['card'],
    customer_email: order.buyerEmail,
    client_reference_id: order.tranId,
    line_items: [
      {
        price_data: {
          currency: 'bdt',
          unit_amount: unitAmount,
          product_data: {
            name: order.batchTitle,
            description: `${order.quantityKg} kg - ${order.cropName} (incl. BDT ${order.deliveryCharge} delivery)`,
          },
        },
        quantity: 1,
      },
    ],
    metadata: {
      orderId,
      tranId: order.tranId,
      batchId,
    },
    success_url: `${serverUrl}/api/payment/success?session_id={CHECKOUT_SESSION_ID}&tranId=${encodeURIComponent(order.tranId)}`,
    cancel_url: `${serverUrl}/api/payment/cancel?tranId=${encodeURIComponent(order.tranId)}&batchId=${encodeURIComponent(batchId)}`,
  });

  if (!session?.url) {
    throw new Error('Stripe did not return a checkout URL.');
  }

  return session.url;
}
