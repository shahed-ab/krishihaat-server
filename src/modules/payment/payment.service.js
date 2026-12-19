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
  const raw = (process.env.SERVER_URL || '').trim();
  if (!raw) {
    throw new ApiError(500, 'SERVER_URL is not configured.');
  }
  return raw.replace(/\/+$/, '');
}

export function getMainClientUrl() {
  const first = (process.env.CLIENT_URL || '')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean)[0];
  if (!first) {
    throw new ApiError(500, 'CLIENT_URL is not configured.');
  }
  return first.replace(/\/+$/, '');
}

function extractCardType(session) {
  const paymentIntent = session?.payment_intent;
  const brand =
    paymentIntent &&
    typeof paymentIntent === 'object' &&
    paymentIntent.payment_method &&
    typeof paymentIntent.payment_method === 'object'
      ? paymentIntent.payment_method.card?.brand
      : null;
  if (typeof brand === 'string' && brand.trim()) {
    const cleaned = brand.trim();
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }
  return 'Stripe';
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

async function finalizePaidSession(order, session) {
  const expectedAmount = Math.round(order.totalAmount * 100);
  const currency = typeof session?.currency === 'string' ? session.currency.toLowerCase() : '';
  const metadataOrderId = session?.metadata?.orderId;
  const isValid =
    session?.payment_status === 'paid' &&
    session?.metadata?.tranId === order.tranId &&
    (!metadataOrderId || metadataOrderId === order._id.toString()) &&
    (!currency || currency === 'bdt') &&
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
    return { valid: false, refundPending: false };
  }

  // Atomically claim the pending order so concurrent callbacks/webhooks cannot double-decrement stock.
  const claimedOrder = await Order.findOneAndUpdate(
    { _id: order._id, status: 'pending' },
    { $set: { status: 'confirmed', paymentStatus: 'paid' } },
    { new: true }
  );

  if (!claimedOrder) {
    const latest = await Order.findById(order._id).lean();
    return {
      valid: true,
      refundPending: latest?.paymentStatus === 'refund_pending',
    };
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
    typeof session.payment_intent === 'string'
      ? session.payment_intent
      : session.payment_intent?.id || session.id;

  await Payment.create({
    orderId: order._id,
    batchId: order.batchId,
    tranId: order.tranId,
    valId,
    amount: order.totalAmount,
    currency: 'BDT',
    status: 'VALID',
    cardType: extractCardType(session),
    buyerEmail: order.buyerEmail,
    operatorEmail: order.operatorEmail,
    cropName: order.cropName,
  });

  if (!updatedBatch) {
    await Order.updateOne(
      { _id: order._id },
      { $set: { status: 'cancelled', paymentStatus: 'refund_pending' } }
    );
    return { valid: true, refundPending: true };
  }

  return { valid: true, refundPending: false };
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
    session = await stripe.checkout.sessions.retrieve(String(sessionId), {
      expand: ['payment_intent.payment_method'],
    });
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

  const result = await finalizePaidSession(order, session);
  if (!result.valid) {
    return failRedirect;
  }

  const refundFlag = result.refundPending ? '&refund=1' : '';
  return `${clientUrl}/payment/success?tranId=${encodeURIComponent(order.tranId)}${refundFlag}`;
}

export async function handleStripeWebhook(rawBody, signature) {
  const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  if (!webhookSecret) {
    throw new ApiError(500, 'STRIPE_WEBHOOK_SECRET is not configured.');
  }
  if (!signature) {
    throw new ApiError(400, 'Missing Stripe signature header.');
  }

  const stripe = getStripe();
  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    throw new ApiError(
      400,
      err instanceof Error ? `Invalid webhook signature: ${err.message}` : 'Invalid webhook signature.'
    );
  }

  const sessionObj = event.data?.object;
  const tranId = String(sessionObj?.metadata?.tranId || '').trim();
  if (!tranId) {
    return { received: true };
  }

  if (event.type === 'checkout.session.completed') {
    const order = await Order.findOne({ tranId });
    if (order && order.status === 'pending') {
      let fullSession = sessionObj;
      try {
        fullSession = await stripe.checkout.sessions.retrieve(sessionObj.id, {
          expand: ['payment_intent.payment_method'],
        });
      } catch {
        // Fall back to webhook event session payload
      }
      await finalizePaidSession(order, fullSession);
    }
  } else if (
    event.type === 'checkout.session.expired' ||
    event.type === 'checkout.session.async_payment_failed'
  ) {
    const outcome = event.type === 'checkout.session.expired' ? 'CANCELLED' : 'FAILED';
    const claimed = await Order.findOneAndUpdate(
      { tranId, status: 'pending' },
      { $set: { status: 'failed' } },
      { new: true }
    );
    if (claimed) {
      await recordFailedOrCancelledPayment(claimed, outcome);
    }
  }

  return { received: true };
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
