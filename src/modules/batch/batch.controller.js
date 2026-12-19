import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  createBatch,
  deleteBatch,
  getBatchOrders,
  getPublicBatchById,
  listPublicBatches,
  updateBatch,
  updateBatchStatus,
} from './batch.service.js';

export const getBatches = asyncHandler(async (req, res) => {
  const result = await listPublicBatches(req.query);
  res.json(result);
});

export const getBatchById = asyncHandler(async (req, res) => {
  const batch = await getPublicBatchById(req.params.id);
  res.json(batch);
});

export const postBatch = asyncHandler(async (req, res) => {
  const batch = await createBatch(req.dbUser, req.body);
  res.status(201).json(batch);
});

export const patchBatch = asyncHandler(async (req, res) => {
  const batch = await updateBatch(req.user.email, req.params.id, req.body);
  res.json(batch);
});

export const removeBatch = asyncHandler(async (req, res) => {
  const result = await deleteBatch(req.user.email, req.params.id);
  res.json(result);
});

export const patchBatchStatus = asyncHandler(async (req, res) => {
  const batch = await updateBatchStatus(req.user.email, req.params.id, req.body?.status);
  res.json(batch);
});

export const fetchBatchOrders = asyncHandler(async (req, res) => {
  const result = await getBatchOrders(req.user.email, req.params.id);
  res.json(result);
});
