import { Router } from 'express';
import { verifyToken } from '../../middlewares/verifyToken.js';
import { getMe } from './user.controller.js';

const router = Router();

router.get('/me', verifyToken, getMe);

export default router;
