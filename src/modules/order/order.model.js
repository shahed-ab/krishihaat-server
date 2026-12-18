import mongoose from 'mongoose';

export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'dispatched',
  'delivered',
  'failed',
  'cancelled',
];

export const PAYMENT_STATUSES = ['unpaid', 'paid', 'refund_pending'];

const orderSchema = new mongoose.Schema(
  {
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch', required: true },
    batchTitle: { type: String, required: true, trim: true },
    cropName: { type: String, required: true, trim: true },
    image: { type: String, default: '', trim: true },
    harvestDate: { type: Date, required: true },
    operatorEmail: { type: String, required: true, lowercase: true, trim: true },
    farmName: { type: String, default: '', trim: true },
    buyerName: { type: String, required: true, trim: true },
    buyerEmail: { type: String, required: true, lowercase: true, trim: true },
    buyerPhone: { type: String, required: true, trim: true },
    deliveryAddress: { type: String, required: true, trim: true },
    deliveryDistrict: { type: String, required: true, trim: true },
    quantityKg: { type: Number, required: true, min: 1 },
    pricePerKg: { type: Number, required: true, min: 1 },
    deliveryCharge: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ORDER_STATUSES, default: 'pending' },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'unpaid' },
    tranId: { type: String, required: true, unique: true, trim: true },
  },
  {
    collection: 'orders',
    timestamps: true,
    versionKey: false,
  }
);

orderSchema.index({ buyerEmail: 1 });
orderSchema.index({ batchId: 1 });
orderSchema.index({ operatorEmail: 1 });

export const Order = mongoose.models.Order || mongoose.model('Order', orderSchema);
