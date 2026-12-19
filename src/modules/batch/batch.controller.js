import { asyncHandler } from '../../utils/asyncHandler.js';
import { getPublicBatchById, listPublicBatches } from './batch.service.js';

export const getBatches = asyncHandler(async (req, res) => {
  const result = await listPublicBatches(req.query);
  res.json(result);
});

export const getBatchById = asyncHandler(async (req, res) => {
  const batch = await getPublicBatchById(req.params.id);
  res.json(batch);
});
