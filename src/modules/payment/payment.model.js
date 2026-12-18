import mongoose from 'mongoose';

export const PAYMENT_RECORD_STATUSES = ['VALID', 'FAILED', 'CANCELLED'];

const paymentSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch', required: true },
    tranId: { type: String, required: true, trim: true },
    valId: { type: String, default: '', trim: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['BDT'], default: 'BDT' },
    status: { type: String, required: true, enum: PAYMENT_RECORD_STATUSES },
    cardType: { type: String, default: '', trim: true },
    buyerEmail: { type: String, required: true, lowercase: true, trim: true },
    operatorEmail: { type: String, required: true, lowercase: true, trim: true },
    cropName: { type: String, required: true, trim: true },
  },
  {
    collection: 'payments',
    timestamps: true,
    versionKey: false,
  }
);

paymentSchema.index({ tranId: 1 });
paymentSchema.index({ buyerEmail: 1 });
paymentSchema.index({ operatorEmail: 1 });
paymentSchema.index({ status: 1 });

export const Payment = mongoose.models.Payment || mongoose.model('Payment', paymentSchema);
