import { Router } from 'express';
import { getBatchById, getBatches } from './batch.controller.js';

const router = Router();

router.get('/batches', getBatches);
router.get('/batches/:id', getBatchById);

export default router;
