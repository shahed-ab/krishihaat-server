import { Batch } from '../batch/batch.model.js';
import { Order } from '../order/order.model.js';
import { Payment } from '../payment/payment.model.js';
import { serializeBatch } from '../batch/batch.service.js';
import { serializeOrder } from '../order/order.service.js';

export async function getOperatorStats(operator) {
  const operatorEmail = operator.email.toLowerCase();

  const [batchAgg, orderAgg, paymentAgg, recentBatches, latestOrders] =
    await Promise.all([
      Batch.aggregate([
        { $match: { operatorEmail } },
        {
          $group: {
            _id: null,
            totalBatches: { $sum: 1 },
            openBatches: {
              $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] },
            },
          },
        },
      ]),
      Order.aggregate([
        { $match: { operatorEmail, paymentStatus: 'paid' } },
        {
          $group: {
            _id: null,
            totalKgSold: { $sum: '$quantityKg' },
          },
        },
      ]),
      Payment.aggregate([
        { $match: { operatorEmail, status: 'VALID' } },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$amount' },
          },
        },
      ]),
      Batch.find({ operatorEmail }).sort({ createdAt: -1 }).limit(5).lean(),
      Order.find({ operatorEmail }).sort({ createdAt: -1 }).limit(5).lean(),
    ]);

  return {
    isVerified: Boolean(operator.isVerified),
    totalBatches: batchAgg[0]?.totalBatches ?? 0,
    openBatches: batchAgg[0]?.openBatches ?? 0,
    totalKgSold: orderAgg[0]?.totalKgSold ?? 0,
    totalRevenue: paymentAgg[0]?.totalRevenue ?? 0,
    recentBatches: recentBatches.map(serializeBatch),
    latestOrders: latestOrders.map(serializeOrder),
  };
}
