import express from 'express';
import cors from 'cors';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import userRouter from './modules/user/user.route.js';
import cropRouter from './modules/crop/crop.route.js';
import batchRouter from './modules/batch/batch.route.js';
import operatorRouter from './modules/operator/operator.route.js';
import orderRouter from './modules/order/order.route.js';
import paymentRouter from './modules/payment/payment.route.js';
import { stripeWebhookCallback } from './modules/payment/payment.controller.js';
import adminRouter from './modules/admin/admin.route.js';
import aiRouter from './modules/ai/ai.route.js';

const app = express();

const getAllowedOrigins = () =>
  (process.env.CLIENT_URL || '')
    .split(',')
    .map((url) => url.trim().replace(/\/+$/, ''))
    .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      const normalized = origin ? origin.replace(/\/+$/, '') : '';
      if (!origin || getAllowedOrigins().includes(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

// Stripe webhooks require the raw request body for signature verification.
app.post(
  '/api/payment/webhook',
  express.raw({ type: 'application/json' }),
  stripeWebhookCallback
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'KrishiHaat API is running' });
});

const apiRouter = express.Router();
apiRouter.use(userRouter);
apiRouter.use(cropRouter);
apiRouter.use(batchRouter);
apiRouter.use(operatorRouter);
apiRouter.use(orderRouter);
apiRouter.use(paymentRouter);
apiRouter.use(adminRouter);
apiRouter.use(aiRouter);
app.use('/api', apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
