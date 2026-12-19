import mongoose from 'mongoose';
import { Crop, CROP_CATEGORIES } from './crop.model.js';
import { Batch } from '../batch/batch.model.js';
import { ApiError } from '../../utils/ApiError.js';

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function serializeCrop(doc) {
  return { ...doc, _id: doc._id.toString() };
}

export async function listCrops({ activeOnly = false } = {}) {
  const filter = activeOnly ? { isActive: true } : {};
  const crops = await Crop.find(filter).sort({ createdAt: -1 }).lean();
  return crops.map(serializeCrop);
}

export async function createCrop(input = {}) {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const category = typeof input.category === 'string' ? input.category.trim() : '';
  const season = typeof input.season === 'string' ? input.season.trim() : '';
  const description = typeof input.description === 'string' ? input.description.trim() : '';
  const image = typeof input.image === 'string' ? input.image.trim() : '';
  const isActive = typeof input.isActive === 'boolean' ? input.isActive : true;

  if (!name || !season || !description) {
    throw new ApiError(400, 'Crop name, season, and description are required.');
  }

  if (!CROP_CATEGORIES.includes(category)) {
    throw new ApiError(400, 'Invalid crop category.');
  }

  const existing = await Crop.exists({
    name: { $regex: new RegExp(`^${escapeRegex(name)}$`, 'i') },
  });
  if (existing) {
    throw new ApiError(409, 'A crop with this name already exists.');
  }

  const crop = await Crop.create({
    name,
    category,
    image,
    season,
    description,
    isActive,
  });

  return serializeCrop(crop.toObject());
}

export async function updateCrop(id, input = {}) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(404, 'Crop not found.');
  }

  const crop = await Crop.findById(id);
  if (!crop) {
    throw new ApiError(404, 'Crop not found.');
  }

  if (input.name !== undefined) {
    const trimmed = typeof input.name === 'string' ? input.name.trim() : '';
    if (!trimmed) {
      throw new ApiError(400, 'Crop name cannot be empty.');
    }
    const duplicate = await Crop.exists({
      _id: { $ne: crop._id },
      name: { $regex: new RegExp(`^${escapeRegex(trimmed)}$`, 'i') },
    });
    if (duplicate) {
      throw new ApiError(409, 'A crop with this name already exists.');
    }
    crop.name = trimmed;
  }

  if (input.category !== undefined) {
    const cat = typeof input.category === 'string' ? input.category.trim() : '';
    if (!CROP_CATEGORIES.includes(cat)) {
      throw new ApiError(400, 'Invalid crop category.');
    }
    crop.category = cat;
  }

  if (input.season !== undefined) {
    const trimmed = typeof input.season === 'string' ? input.season.trim() : '';
    if (!trimmed) {
      throw new ApiError(400, 'Season cannot be empty.');
    }
    crop.season = trimmed;
  }

  if (input.description !== undefined) {
    crop.description = typeof input.description === 'string' ? input.description.trim() : '';
  }

  if (input.image !== undefined) {
    crop.image = typeof input.image === 'string' ? input.image.trim() : '';
  }

  if (input.isActive !== undefined) {
    if (typeof input.isActive !== 'boolean') {
      throw new ApiError(400, 'isActive must be a boolean.');
    }
    crop.isActive = input.isActive;
  }

  await crop.save();
  return serializeCrop(crop.toObject());
}

export async function deleteCrop(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(404, 'Crop not found.');
  }

  const crop = await Crop.findById(id);
  if (!crop) {
    throw new ApiError(404, 'Crop not found.');
  }

  const usedInBatch = await Batch.exists({ cropId: crop._id });
  if (usedInBatch) {
    throw new ApiError(409, 'This crop is used by batches and cannot be deleted');
  }

  await crop.deleteOne();
  return { deletedId: id };
}
