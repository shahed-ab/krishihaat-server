import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  handlePaymentFailOrCancel,
  handlePaymentSuccess,
  handleStripeWebhook,
  listMyPayments,
} from './payment.service.js';

export const paymentSuccessCallback = asyncHandler(async (req, res) => {
  const redirectUrl = await handlePaymentSuccess({
    sessionId: req.query.session_id,
    tranId: req.query.tranId,
  });
  res.redirect(303, redirectUrl);
});

export const paymentFailCallback = asyncHandler(async (req, res) => {
  const redirectUrl = await handlePaymentFailOrCancel({
    tranId: req.query.tranId,
    batchId: req.query.batchId,
    outcome: 'FAILED',
  });
  res.redirect(303, redirectUrl);
});

export const paymentCancelCallback = asyncHandler(async (req, res) => {
  const redirectUrl = await handlePaymentFailOrCancel({
    tranId: req.query.tranId,
    batchId: req.query.batchId,
    outcome: 'CANCELLED',
  });
  res.redirect(303, redirectUrl);
});

export const stripeWebhookCallback = asyncHandler(async (req, res) => {
  const result = await handleStripeWebhook(
    req.body,
    req.headers['stripe-signature']
  );
  res.json(result);
});

export const getMyPayments = asyncHandler(async (req, res) => {
  const payments = await listMyPayments(req.user.email);
  res.json(payments);
});
