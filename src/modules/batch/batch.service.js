import mongoose from 'mongoose';
import { Batch } from './batch.model.js';
import { ApiError } from '../../utils/ApiError.js';

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function serializeBatch(doc) {
  return {
    ...doc,
    _id: doc._id.toString(),
    cropId: doc.cropId ? doc.cropId.toString() : '',
  };
}

export async function listPublicBatches(query = {}) {
  const filter = { status: 'open' };

  const search = typeof query.search === 'string' ? query.search.trim() : '';
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: regex }, { cropName: regex }];
  }

  const category = typeof query.category === 'string' ? query.category.trim() : '';
  if (category && category !== 'all') {
    filter.category = category;
  }

  const district = typeof query.district === 'string' ? query.district.trim() : '';
  if (district && district !== 'all') {
    filter.district = district;
  }

  if (query.inStock === 'true') {
    filter.availableKg = { $gt: 0 };
  }

  let sortOption = { createdAt: -1 };
  if (query.sort === 'price-asc') {
    sortOption = { pricePerKg: 1 };
  } else if (query.sort === 'price-desc') {
    sortOption = { pricePerKg: -1 };
  } else if (query.sort === 'harvest-asc') {
    sortOption = { harvestDate: 1 };
  }

  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(rawLimit, 100) : 9;
  const skip = (page - 1) * limit;

  const [batches, total] = await Promise.all([
    Batch.find(filter).sort(sortOption).skip(skip).limit(limit).lean(),
    Batch.countDocuments(filter),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    batches: batches.map(serializeBatch),
    total,
    page,
    totalPages,
  };
}

export async function getPublicBatchById(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(404, 'Harvest batch not found.');
  }

  const batch = await Batch.findById(id).lean();
  if (!batch) {
    throw new ApiError(404, 'Harvest batch not found.');
  }

  return serializeBatch(batch);
}
