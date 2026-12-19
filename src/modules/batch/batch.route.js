import { Router } from 'express';
import { verifyToken } from '../../middlewares/verifyToken.js';
import { verifyOperator, verifyVerifiedOperator } from '../../middlewares/roles.js';
import {
  fetchBatchOrders,
  getBatchById,
  getBatches,
  patchBatch,
  patchBatchStatus,
  postBatch,
  removeBatch,
} from './batch.controller.js';

const router = Router();

router.get('/batches', getBatches);
router.get('/batches/:id', getBatchById);
router.post('/batches', verifyToken, verifyVerifiedOperator, postBatch);
router.patch('/batches/:id', verifyToken, verifyVerifiedOperator, patchBatch);
router.patch('/batches/:id/status', verifyToken, verifyOperator, patchBatchStatus);
router.get('/batches/:id/orders', verifyToken, verifyOperator, fetchBatchOrders);
router.delete('/batches/:id', verifyToken, verifyOperator, removeBatch);

export default router;
