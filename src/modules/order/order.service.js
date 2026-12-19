import mongoose from 'mongoose';
import { Order, ORDER_STATUSES } from './order.model.js';
import { Batch } from '../batch/batch.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { generateTranId } from '../../utils/tranId.js';
import { createCheckoutSession } from '../payment/payment.service.js';

export function serializeOrder(doc) {
  return {
    ...doc,
    _id: doc._id.toString(),
    batchId: doc.batchId ? doc.batchId.toString() : '',
  };
}

export async function createOrder(buyer, input = {}) {
  const { batchId } = input;
  if (!batchId || !mongoose.Types.ObjectId.isValid(batchId)) {
    throw new ApiError(404, 'Harvest batch not found.');
  }

  const batch = await Batch.findById(batchId).lean();
  if (!batch) {
    throw new ApiError(404, 'Harvest batch not found.');
  }

  if (batch.status !== 'open') {
    throw new ApiError(400, 'This batch is not open for pre-orders.');
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  if (new Date(batch.harvestDate) <= today) {
    throw new ApiError(400, 'The harvest date for this batch has already passed.');
  }

  if (batch.availableKg <= 0) {
    throw new ApiError(400, 'This batch is sold out.');
  }

  const quantityKg = Number(input.quantityKg);
  if (!Number.isInteger(quantityKg) || quantityKg <= 0) {
    throw new ApiError(400, 'Quantity must be a whole number in kg.');
  }

  if (quantityKg < batch.minOrderKg) {
    throw new ApiError(
      400,
      `Minimum order quantity is ${batch.minOrderKg} kg for this batch.`
    );
  }

  if (quantityKg > batch.availableKg) {
    throw new ApiError(400, `Only ${batch.availableKg} kg available in this batch.`);
  }

  const buyerPhone =
    typeof input.buyerPhone === 'string' ? input.buyerPhone.trim() : '';
  const deliveryAddress =
    typeof input.deliveryAddress === 'string' ? input.deliveryAddress.trim() : '';
  const deliveryDistrict =
    typeof input.deliveryDistrict === 'string' ? input.deliveryDistrict.trim() : '';
  const buyerName =
    (typeof input.buyerName === 'string' && input.buyerName.trim()) ||
    buyer.name ||
    'Customer';

  if (!buyerPhone || !deliveryAddress || !deliveryDistrict) {
    throw new ApiError(
      400,
      'Phone number, delivery district, and delivery address are required.'
    );
  }

  const totalAmount = quantityKg * batch.pricePerKg + batch.deliveryCharge;

  const order = await Order.create({
    batchId: batch._id,
    batchTitle: batch.title,
    cropName: batch.cropName,
    image: batch.image,
    harvestDate: batch.harvestDate,
    operatorEmail: batch.operatorEmail,
    farmName: batch.farmName,
    buyerName,
    buyerEmail: buyer.email,
    buyerPhone,
    deliveryAddress,
    deliveryDistrict,
    quantityKg,
    pricePerKg: batch.pricePerKg,
    deliveryCharge: batch.deliveryCharge,
    totalAmount,
    status: 'pending',
    paymentStatus: 'unpaid',
    tranId: generateTranId(),
  });

  let gatewayUrl;
  try {
    gatewayUrl = await createCheckoutSession(order);
  } catch (err) {
    order.status = 'failed';
    await order.save();
    throw new ApiError(
      502,
      err instanceof Error
        ? `Payment gateway error: ${err.message}`
        : 'Unable to initialize payment session.'
    );
  }

  return {
    orderId: order._id.toString(),
    tranId: order.tranId,
    gatewayUrl,
  };
}

export async function listMyOrders(buyerEmail, status) {
  const filter = { buyerEmail: buyerEmail.toLowerCase() };
  if (status && status !== 'all') {
    if (!ORDER_STATUSES.includes(status)) {
      throw new ApiError(400, 'Invalid order status filter.');
    }
    filter.status = status;
  }

  const orders = await Order.find(filter).sort({ createdAt: -1 }).lean();
  return orders.map(serializeOrder);
}

export async function getMyOrderByTranId(buyerEmail, tranId) {
  const order = await Order.findOne({
    tranId: String(tranId).trim(),
    buyerEmail: buyerEmail.toLowerCase(),
  }).lean();

  if (!order) {
    throw new ApiError(404, 'Order not found.');
  }

  return serializeOrder(order);
}
