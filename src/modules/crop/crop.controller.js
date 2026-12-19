import { asyncHandler } from '../../utils/asyncHandler.js';
import { createCrop, deleteCrop, listCrops, updateCrop } from './crop.service.js';

export const getCrops = asyncHandler(async (req, res) => {
  const activeOnly = req.query.active === 'true';
  const crops = await listCrops({ activeOnly });
  res.json(crops);
});

export const postCrop = asyncHandler(async (req, res) => {
  const crop = await createCrop(req.body);
  res.status(201).json(crop);
});

export const patchCrop = asyncHandler(async (req, res) => {
  const crop = await updateCrop(req.params.id, req.body);
  res.json(crop);
});

export const removeCrop = asyncHandler(async (req, res) => {
  const result = await deleteCrop(req.params.id);
  res.json(result);
});
