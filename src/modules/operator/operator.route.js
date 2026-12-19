import { Router } from 'express';
import { verifyToken } from '../../middlewares/verifyToken.js';
import { verifyOperator } from '../../middlewares/roles.js';
import { getMyBatches } from './operator.controller.js';

const router = Router();

router.get('/operator/batches', verifyToken, verifyOperator, getMyBatches);

export default router;
