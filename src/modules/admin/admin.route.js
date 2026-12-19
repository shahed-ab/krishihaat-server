import { Router } from 'express';
import { verifyToken } from '../../middlewares/verifyToken.js';
import { verifyAdmin } from '../../middlewares/roles.js';
import {
  getBatches,
  getPayments,
  getStats,
  getUsers,
  patchVerifyOperator,
} from './admin.controller.js';

const router = Router();

router.get('/admin/users', verifyToken, verifyAdmin, getUsers);
router.patch('/admin/users/:id/verify', verifyToken, verifyAdmin, patchVerifyOperator);
router.get('/admin/batches', verifyToken, verifyAdmin, getBatches);
router.get('/admin/payments', verifyToken, verifyAdmin, getPayments);
router.get('/admin/stats', verifyToken, verifyAdmin, getStats);

export default router;
