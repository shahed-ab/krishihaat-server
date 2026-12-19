import mongoose from 'mongoose';
import { Batch } from './batch.model.js';
import { Crop } from '../crop/crop.model.js';
import { Order } from '../order/order.model.js';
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

function parseFutureDate(raw) {
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, 'Invalid harvest date.');
  }
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  if (date <= today) {
    throw new ApiError(400, 'Harvest date must be in the future.');
  }
  return date;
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

export async function listOperatorBatches(operatorEmail) {
  const batches = await Batch.find({ operatorEmail: operatorEmail.toLowerCase() })
    .sort({ createdAt: -1 })
    .lean();
  return batches.map(serializeBatch);
}

export async function createBatch(operator, input = {}) {
  const { cropId } = input;
  if (!cropId || !mongoose.Types.ObjectId.isValid(cropId)) {
    throw new ApiError(400, 'Valid cropId is required.');
  }

  const crop = await Crop.findById(cropId).lean();
  if (!crop) {
    throw new ApiError(404, 'Selected crop was not found.');
  }
  if (!crop.isActive) {
    throw new ApiError(400, 'Inactive crops cannot be used for new harvest batches.');
  }

  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const description = typeof input.description === 'string' ? input.description.trim() : '';
  const district = typeof input.district === 'string' ? input.district.trim() : '';
  const image = typeof input.image === 'string' ? input.image.trim() : '';

  if (!title || !description || !district || !input.harvestDate) {
    throw new ApiError(400, 'Title, description, district, and harvest date are required.');
  }

  const harvestDate = parseFutureDate(input.harvestDate);

  const totalKg = Number(input.totalKg);
  const pricePerKg = Number(input.pricePerKg);
  const minOrderKg = Number(input.minOrderKg);
  const deliveryCharge = Number(input.deliveryCharge);

  if (
    !Number.isFinite(totalKg) ||
    totalKg <= 0 ||
    !Number.isFinite(pricePerKg) ||
    pricePerKg <= 0 ||
    !Number.isFinite(minOrderKg) ||
    minOrderKg < 1
  ) {
    throw new ApiError(400, 'Total kg, price per kg, and min order kg must be positive.');
  }

  if (minOrderKg > totalKg) {
    throw new ApiError(400, 'Minimum order kg cannot exceed total batch kg.');
  }

  if (!Number.isFinite(deliveryCharge) || deliveryCharge < 0) {
    throw new ApiError(400, 'Delivery charge must be zero or positive.');
  }

  const batch = await Batch.create({
    cropId: crop._id,
    cropName: crop.name,
    category: crop.category,
    title,
    description,
    image: image || crop.image,
    district,
    harvestDate,
    totalKg,
    availableKg: totalKg,
    pricePerKg,
    minOrderKg,
    deliveryCharge,
    status: 'open',
    operatorName: operator.name,
    operatorEmail: operator.email,
    farmName: operator.farmName || operator.name,
  });

  return serializeBatch(batch.toObject());
}

export async function updateBatch(operatorEmail, batchId, input = {}) {
  if (!mongoose.Types.ObjectId.isValid(batchId)) {
    throw new ApiError(404, 'Harvest batch not found.');
  }

  const batch = await Batch.findById(batchId);
  if (!batch) {
    throw new ApiError(404, 'Harvest batch not found.');
  }

  if (batch.operatorEmail !== operatorEmail.toLowerCase()) {
    throw new ApiError(403, 'You can only edit your own batches.');
  }

  if (batch.status !== 'open') {
    throw new ApiError(400, 'Only open batches can be edited.');
  }

  const soldKg = batch.totalKg - batch.availableKg;
  let nextTotalKg = batch.totalKg;
  let nextAvailableKg = batch.availableKg;

  if (input.totalKg !== undefined) {
    const parsedTotal = Number(input.totalKg);
    if (!Number.isFinite(parsedTotal) || parsedTotal <= 0) {
      throw new ApiError(400, 'Total kg must be positive.');
    }
    if (parsedTotal < soldKg) {
      throw new ApiError(400, `Total kg cannot go below ${soldKg} kg already sold.`);
    }
    nextTotalKg = parsedTotal;
    nextAvailableKg = parsedTotal - soldKg;
  }

  const nextMinOrderKg =
    input.minOrderKg !== undefined ? Number(input.minOrderKg) : batch.minOrderKg;
  if (!Number.isFinite(nextMinOrderKg) || nextMinOrderKg < 1 || nextMinOrderKg > nextTotalKg) {
    throw new ApiError(
      400,
      'Minimum order kg must be at least 1 and cannot exceed total kg.'
    );
  }

  const nextPricePerKg =
    input.pricePerKg !== undefined ? Number(input.pricePerKg) : batch.pricePerKg;
  if (!Number.isFinite(nextPricePerKg) || nextPricePerKg <= 0) {
    throw new ApiError(400, 'Price per kg must be greater than zero.');
  }

  const nextDeliveryCharge =
    input.deliveryCharge !== undefined ? Number(input.deliveryCharge) : batch.deliveryCharge;
  if (!Number.isFinite(nextDeliveryCharge) || nextDeliveryCharge < 0) {
    throw new ApiError(400, 'Delivery charge cannot be negative.');
  }

  if (input.title !== undefined) {
    const trimmed = typeof input.title === 'string' ? input.title.trim() : '';
    if (!trimmed) throw new ApiError(400, 'Title cannot be empty.');
    batch.title = trimmed;
  }

  if (input.description !== undefined) {
    const trimmed = typeof input.description === 'string' ? input.description.trim() : '';
    if (!trimmed) throw new ApiError(400, 'Description cannot be empty.');
    batch.description = trimmed;
  }

  if (input.district !== undefined) {
    const trimmed = typeof input.district === 'string' ? input.district.trim() : '';
    if (!trimmed) throw new ApiError(400, 'District cannot be empty.');
    batch.district = trimmed;
  }

  if (input.image !== undefined) {
    batch.image = typeof input.image === 'string' ? input.image.trim() : '';
  }

  if (input.harvestDate !== undefined) {
    batch.harvestDate = parseFutureDate(input.harvestDate);
  }

  batch.totalKg = nextTotalKg;
  batch.availableKg = nextAvailableKg;
  batch.minOrderKg = nextMinOrderKg;
  batch.pricePerKg = nextPricePerKg;
  batch.deliveryCharge = nextDeliveryCharge;

  await batch.save();
  return serializeBatch(batch.toObject());
}

export async function deleteBatch(operatorEmail, batchId) {
  if (!mongoose.Types.ObjectId.isValid(batchId)) {
    throw new ApiError(404, 'Harvest batch not found.');
  }

  const batch = await Batch.findById(batchId);
  if (!batch) {
    throw new ApiError(404, 'Harvest batch not found.');
  }

  if (batch.operatorEmail !== operatorEmail.toLowerCase()) {
    throw new ApiError(403, 'You can only delete your own batches.');
  }

  const hasPaidOrConfirmed = await Order.exists({
    batchId: batch._id,
    $or: [
      { paymentStatus: 'paid' },
      { status: { $in: ['confirmed', 'dispatched', 'delivered'] } },
    ],
  });
  if (hasPaidOrConfirmed) {
    throw new ApiError(409, 'Cannot delete a batch that has paid or confirmed orders.');
  }

  await batch.deleteOne();
  return { deletedId: batchId };
}

function serializeOrder(doc) {
  return {
    ...doc,
    _id: doc._id.toString(),
    batchId: doc.batchId ? doc.batchId.toString() : '',
  };
}

export async function updateBatchStatus(operatorEmail, batchId, nextStatus) {
  if (!mongoose.Types.ObjectId.isValid(batchId)) {
    throw new ApiError(404, 'Harvest batch not found.');
  }

  const batch = await Batch.findById(batchId);
  if (!batch) {
    throw new ApiError(404, 'Harvest batch not found.');
  }

  if (batch.operatorEmail !== operatorEmail.toLowerCase()) {
    throw new ApiError(403, 'You can only update your own batches.');
  }

  if (batch.status === 'delivered' || batch.status === 'cancelled') {
    throw new ApiError(400, 'Delivered and cancelled batches are final.');
  }

  const allowedTransitions = {
    open: ['dispatched', 'cancelled'],
    dispatched: ['delivered'],
  };

  if (!allowedTransitions[batch.status]?.includes(nextStatus)) {
    throw new ApiError(400, `Cannot change batch status from ${batch.status} to ${nextStatus}.`);
  }

  batch.status = nextStatus;
  await batch.save();

  if (nextStatus === 'dispatched') {
    await Order.updateMany(
      { batchId: batch._id, status: 'confirmed' },
      { $set: { status: 'dispatched' } }
    );
  } else if (nextStatus === 'delivered') {
    await Order.updateMany(
      { batchId: batch._id, status: 'dispatched' },
      { $set: { status: 'delivered' } }
    );
  } else if (nextStatus === 'cancelled') {
    await Promise.all([
      Order.updateMany(
        { batchId: batch._id, status: 'confirmed' },
        { $set: { status: 'cancelled', paymentStatus: 'refund_pending' } }
      ),
      Order.updateMany(
        { batchId: batch._id, status: 'pending' },
        { $set: { status: 'cancelled' } }
      ),
    ]);
  }

  return serializeBatch(batch.toObject());
}

export async function getBatchOrders(operatorEmail, batchId) {
  if (!mongoose.Types.ObjectId.isValid(batchId)) {
    throw new ApiError(404, 'Harvest batch not found.');
  }

  const batch = await Batch.findById(batchId).lean();
  if (!batch) {
    throw new ApiError(404, 'Harvest batch not found.');
  }

  if (batch.operatorEmail !== operatorEmail.toLowerCase()) {
    throw new ApiError(403, 'You can only view orders for your own batches.');
  }

  const orders = await Order.find({ batchId: batch._id }).sort({ createdAt: -1 }).lean();
  const revenue = orders
    .filter((o) => o.paymentStatus === 'paid')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  return {
    batch: serializeBatch(batch),
    orders: orders.map(serializeOrder),
    summary: {
      totalOrders: orders.length,
      kgSold: batch.totalKg - batch.availableKg,
      kgLeft: batch.availableKg,
      revenue,
    },
  };
}
