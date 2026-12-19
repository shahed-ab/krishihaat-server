import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  createOrder,
  getMyOrderByTranId,
  listMyOrders,
} from './order.service.js';

export const postOrder = asyncHandler(async (req, res) => {
  const order = await createOrder(req.dbUser, req.body);
  res.status(201).json(order);
});

export const getMyOrders = asyncHandler(async (req, res) => {
  const orders = await listMyOrders(req.user.email, req.query.status);
  res.json(orders);
});

export const getOrderByTran = asyncHandler(async (req, res) => {
  const order = await getMyOrderByTranId(req.user.email, req.params.tranId);
  res.json(order);
});
