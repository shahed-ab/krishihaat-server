import mongoose from 'mongoose';
import { User, USER_ROLES } from '../user/user.model.js';
import { CROP_CATEGORIES } from '../crop/crop.model.js';
import { Batch, BATCH_STATUSES } from '../batch/batch.model.js';
import { Payment, PAYMENT_RECORD_STATUSES } from '../payment/payment.model.js';
import { serializeBatch } from '../batch/batch.service.js';
import { ApiError } from '../../utils/ApiError.js';

function serializeUser(doc) {
  return { ...doc, _id: doc._id.toString() };
}

function serializePayment(doc) {
  return {
    ...doc,
    _id: doc._id.toString(),
    orderId: doc.orderId ? doc.orderId.toString() : '',
    batchId: doc.batchId ? doc.batchId.toString() : '',
  };
}

export async function listAdminUsers(role) {
  const filter = {};
  if (role && role !== 'all') {
    if (!USER_ROLES.includes(role)) {
      throw new ApiError(400, 'Invalid role filter.');
    }
    filter.role = role;
  }

  const users = await User.find(filter).sort({ createdAt: -1 }).lean();
  return users.map(serializeUser);
}

export async function verifyOperatorAccount(id, body = {}) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(404, 'User not found.');
  }

  const user = await User.findById(id);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  if (user.role !== 'operator') {
    throw new ApiError(400, 'Only operator accounts can be verified or unverified.');
  }

  user.isVerified =
    typeof body.isVerified === 'boolean' ? body.isVerified : !user.isVerified;
  await user.save();

  return serializeUser(user.toObject());
}

export async function listAdminBatches(status) {
  const filter = {};
  if (status && status !== 'all') {
    if (!BATCH_STATUSES.includes(status)) {
      throw new ApiError(400, 'Invalid batch status filter.');
    }
    filter.status = status;
  }

  const batches = await Batch.find(filter).sort({ createdAt: -1 }).lean();
  return batches.map(serializeBatch);
}

export async function listAdminPayments(status) {
  const filter = {};
  if (status && status !== 'all') {
    if (!PAYMENT_RECORD_STATUSES.includes(status)) {
      throw new ApiError(400, 'Invalid payment status filter.');
    }
    filter.status = status;
  }

  const [transactions, revenueAgg] = await Promise.all([
    Payment.find(filter).sort({ createdAt: -1 }).lean(),
    Payment.aggregate([
      { $match: { status: 'VALID' } },
      { $group: { _id: null, totalValidRevenue: { $sum: '$amount' } } },
    ]),
  ]);

  return {
    transactions: transactions.map(serializePayment),
    totalValidRevenue: revenueAgg[0]?.totalValidRevenue ?? 0,
  };
}

export async function getAdminStats() {
  const [userAgg, totalBatches, revenueAgg, categoryAgg] = await Promise.all([
    User.aggregate([
      {
        $group: {
          _id: null,
          totalUsers: {
            $sum: { $cond: [{ $eq: ['$role', 'user'] }, 1, 0] },
          },
          totalOperators: {
            $sum: { $cond: [{ $eq: ['$role', 'operator'] }, 1, 0] },
          },
          pendingOperators: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$role', 'operator'] },
                    { $ne: ['$isVerified', true] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    Batch.countDocuments(),
    Payment.aggregate([
      { $match: { status: 'VALID' } },
      { $group: { _id: null, totalRevenue: { $sum: '$amount' } } },
    ]),
    Payment.aggregate([
      { $match: { status: 'VALID' } },
      {
        $lookup: {
          from: 'batches',
          localField: 'batchId',
          foreignField: '_id',
          as: 'batch',
        },
      },
      { $unwind: '$batch' },
      {
        $group: {
          _id: '$batch.category',
          revenue: { $sum: '$amount' },
        },
      },
    ]),
  ]);

  const categoryTotals = new Map(categoryAgg.map((item) => [item._id, item.revenue]));

  return {
    totalUsers: userAgg[0]?.totalUsers ?? 0,
    totalOperators: userAgg[0]?.totalOperators ?? 0,
    pendingOperators: userAgg[0]?.pendingOperators ?? 0,
    totalBatches,
    totalRevenue: revenueAgg[0]?.totalRevenue ?? 0,
    revenueByCategory: CROP_CATEGORIES.map((category) => ({
      category,
      revenue: categoryTotals.get(category) ?? 0,
    })),
  };
}
