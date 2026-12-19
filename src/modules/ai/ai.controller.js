import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  chatWithAssistant,
  describeBatch,
  getBatchTips,
  suggestPrice,
} from './ai.service.js';

export const postAiChat = asyncHandler(async (req, res) => {
  const result = await chatWithAssistant(req.body?.message);
  res.json(result);
});

export const postAiTips = asyncHandler(async (req, res) => {
  const result = await getBatchTips(req.body?.batchId);
  res.json(result);
});

export const postAiDescribe = asyncHandler(async (req, res) => {
  const result = await describeBatch(req.body);
  res.json(result);
});

export const postAiPrice = asyncHandler(async (req, res) => {
  const result = await suggestPrice(req.body);
  res.json(result);
});
