import { Router } from 'express';
import { verifyToken } from '../../middlewares/verifyToken.js';
import { verifyOperator, verifyUser } from '../../middlewares/roles.js';
import {
  postAiChat,
  postAiDescribe,
  postAiPrice,
  postAiTips,
} from './ai.controller.js';

const router = Router();

router.post('/ai/chat', verifyToken, verifyUser, postAiChat);
router.post('/ai/tips', verifyToken, verifyUser, postAiTips);
router.post('/ai/describe', verifyToken, verifyOperator, postAiDescribe);
router.post('/ai/price', verifyToken, verifyOperator, postAiPrice);

export default router;
