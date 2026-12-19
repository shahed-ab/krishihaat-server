import { Router } from 'express';
import { verifyToken } from '../../middlewares/verifyToken.js';
import { verifyUser } from '../../middlewares/roles.js';
import { getMyOrders, getOrderByTran, postOrder } from './order.controller.js';

const router = Router();

router.post('/orders', verifyToken, verifyUser, postOrder);
router.get('/orders/my', verifyToken, verifyUser, getMyOrders);
router.get('/orders/by-tran/:tranId', verifyToken, verifyUser, getOrderByTran);

export default router;
