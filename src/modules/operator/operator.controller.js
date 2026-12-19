import { asyncHandler } from '../../utils/asyncHandler.js';
import { listOperatorBatches } from '../batch/batch.service.js';

export const getMyBatches = asyncHandler(async (req, res) => {
  const batches = await listOperatorBatches(req.user.email);
  res.json(batches);
});
