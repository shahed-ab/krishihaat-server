import Stripe from 'stripe';
import { Batch } from '../batch/batch.model.js';
import { Order } from '../order/order.model.js';
import { Payment } from './payment.model.js';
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

export function getMainClientUrl() {
  const first = (process.env.CLIENT_URL || 'http://localhost:3000')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean)[0];
  return (first || 'http://localhost:3000').replace(/\/+$/, '');
}

function serializePayment(doc) {
  return {
    ...doc,
    _id: doc._id.toString(),
    orderId: doc.orderId ? doc.orderId.toString() : '',
    batchId: doc.batchId ? doc.batchId.toString() : '',
  };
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

async function recordFailedOrCancelledPayment(order, status) {
  await Payment.create({
    orderId: order._id,
    batchId: order.batchId,
    tranId: order.tranId,
    valId: '',
    amount: order.totalAmount,
    currency: 'BDT',
    status,
    cardType: 'Stripe',
    buyerEmail: order.buyerEmail,
    operatorEmail: order.operatorEmail,
    cropName: order.cropName,
  });
}

export async function handlePaymentSuccess({ sessionId, tranId }) {
  const clientUrl = getMainClientUrl();
  const safeTranId = String(tranId || '').trim();

  if (!safeTranId) {
    return `${clientUrl}/payment/fail`;
  }

  const order = await Order.findOne({ tranId: safeTranId });
  if (!order) {
    return `${clientUrl}/payment/fail?tranId=${encodeURIComponent(safeTranId)}`;
  }

  if (order.status !== 'pending') {
    const refundFlag = order.paymentStatus === 'refund_pending' ? '&refund=1' : '';
    return `${clientUrl}/payment/success?tranId=${encodeURIComponent(order.tranId)}${refundFlag}`;
  }

  const failRedirect = `${clientUrl}/payment/fail?tranId=${encodeURIComponent(order.tranId)}&batchId=${encodeURIComponent(order.batchId.toString())}`;

  if (!sessionId) {
    const claimedFail = await Order.findOneAndUpdate(
      { _id: order._id, status: 'pending' },
      { $set: { status: 'failed' } },
      { new: true }
    );
    if (claimedFail) {
      await recordFailedOrCancelledPayment(claimedFail, 'FAILED');
    }
    return failRedirect;
  }

  let session;
  try {
    const stripe = getStripe();
    session = await stripe.checkout.sessions.retrieve(String(sessionId));
  } catch {
    const claimedFail = await Order.findOneAndUpdate(
      { _id: order._id, status: 'pending' },
      { $set: { status: 'failed' } },
      { new: true }
    );
    if (claimedFail) {
      await recordFailedOrCancelledPayment(claimedFail, 'FAILED');
    }
    return failRedirect;
  }

  const expectedAmount = Math.round(order.totalAmount * 100);
  const isValid =
    session?.payment_status === 'paid' &&
    session?.metadata?.tranId === order.tranId &&
    session?.amount_total === expectedAmount;

  if (!isValid) {
    const claimedFail = await Order.findOneAndUpdate(
      { _id: order._id, status: 'pending' },
      { $set: { status: 'failed' } },
      { new: true }
    );
    if (claimedFail) {
      await recordFailedOrCancelledPayment(claimedFail, 'FAILED');
    }
    return failRedirect;
  }

  // Atomically claim the pending order so concurrent callbacks cannot double-decrement stock.
  const claimedOrder = await Order.findOneAndUpdate(
    { _id: order._id, status: 'pending' },
    { $set: { status: 'confirmed', paymentStatus: 'paid' } },
    { new: true }
  );

  if (!claimedOrder) {
    const latest = await Order.findById(order._id).lean();
    const refundFlag = latest?.paymentStatus === 'refund_pending' ? '&refund=1' : '';
    return `${clientUrl}/payment/success?tranId=${encodeURIComponent(order.tranId)}${refundFlag}`;
  }

  const updatedBatch = await Batch.findOneAndUpdate(
    {
      _id: order.batchId,
      status: 'open',
      availableKg: { $gte: order.quantityKg },
    },
    { $inc: { availableKg: -order.quantityKg } },
    { new: true }
  );

  const valId =
    typeof session.payment_intent === 'string' ? session.payment_intent : session.id;

  await Payment.create({
    orderId: order._id,
    batchId: order.batchId,
    tranId: order.tranId,
    valId,
    amount: order.totalAmount,
    currency: 'BDT',
    status: 'VALID',
    cardType: 'Stripe',
    buyerEmail: order.buyerEmail,
    operatorEmail: order.operatorEmail,
    cropName: order.cropName,
  });

  if (!updatedBatch) {
    await Order.updateOne(
      { _id: order._id },
      { $set: { status: 'cancelled', paymentStatus: 'refund_pending' } }
    );
    return `${clientUrl}/payment/success?tranId=${encodeURIComponent(order.tranId)}&refund=1`;
  }

  return `${clientUrl}/payment/success?tranId=${encodeURIComponent(order.tranId)}`;
}

export async function handlePaymentFailOrCancel({ tranId, batchId, outcome }) {
  const clientUrl = getMainClientUrl();
  const safeTranId = String(tranId || '').trim();
  const page = outcome === 'CANCELLED' ? 'cancel' : 'fail';
  let safeBatchId = String(batchId || '').trim();

  if (safeTranId) {
    const claimed = await Order.findOneAndUpdate(
      { tranId: safeTranId, status: 'pending' },
      { $set: { status: 'failed' } },
      { new: true }
    );
    if (claimed) {
      safeBatchId = safeBatchId || claimed.batchId.toString();
      await recordFailedOrCancelledPayment(claimed, outcome);
    } else if (!safeBatchId) {
      const existing = await Order.findOne({ tranId: safeTranId }).lean();
      if (existing?.batchId) {
        safeBatchId = existing.batchId.toString();
      }
    }
  }

  const params = new URLSearchParams();
  if (safeTranId) params.set('tranId', safeTranId);
  if (safeBatchId) params.set('batchId', safeBatchId);
  const query = params.toString();
  return `${clientUrl}/payment/${page}${query ? `?${query}` : ''}`;
}

export async function listMyPayments(buyerEmail) {
  const payments = await Payment.find({ buyerEmail: buyerEmail.toLowerCase() })
    .sort({ createdAt: -1 })
    .lean();
  return payments.map(serializePayment);
}
