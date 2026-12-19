import { Router } from 'express';
import { verifyToken } from '../../middlewares/verifyToken.js';
import { verifyOperator } from '../../middlewares/roles.js';
import { fetchOperatorStats, getMyBatches } from './operator.controller.js';

const router = Router();

router.get('/operator/batches', verifyToken, verifyOperator, getMyBatches);
router.get('/operator/stats', verifyToken, verifyOperator, fetchOperatorStats);

export default router;
