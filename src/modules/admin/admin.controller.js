import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  getAdminStats,
  listAdminBatches,
  listAdminPayments,
  listAdminUsers,
  verifyOperatorAccount,
} from './admin.service.js';

export const getUsers = asyncHandler(async (req, res) => {
  const users = await listAdminUsers(req.query.role);
  res.json(users);
});

export const patchVerifyOperator = asyncHandler(async (req, res) => {
  const user = await verifyOperatorAccount(req.params.id, req.body);
  res.json(user);
});

export const getBatches = asyncHandler(async (req, res) => {
  const batches = await listAdminBatches(req.query.status);
  res.json(batches);
});

export const getPayments = asyncHandler(async (req, res) => {
  const result = await listAdminPayments(req.query.status);
  res.json(result);
});

export const getStats = asyncHandler(async (req, res) => {
  const stats = await getAdminStats();
  res.json(stats);
});
