import { Router } from 'express';
import { verifyToken } from '../../middlewares/verifyToken.js';
import { verifyUser } from '../../middlewares/roles.js';
import {
  getMyPayments,
  paymentCancelCallback,
  paymentFailCallback,
  paymentSuccessCallback,
} from './payment.controller.js';

const router = Router();

router.get('/payment/success', paymentSuccessCallback);
router.get('/payment/fail', paymentFailCallback);
router.get('/payment/cancel', paymentCancelCallback);
router.get('/payments/my', verifyToken, verifyUser, getMyPayments);

export default router;
