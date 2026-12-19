import { asyncHandler } from '../../utils/asyncHandler.js';
import { listOperatorBatches } from '../batch/batch.service.js';
import { getOperatorStats } from './operator.service.js';

export const getMyBatches = asyncHandler(async (req, res) => {
  const batches = await listOperatorBatches(req.user.email);
  res.json(batches);
});

export const fetchOperatorStats = asyncHandler(async (req, res) => {
  const stats = await getOperatorStats(req.dbUser);
  res.json(stats);
});
