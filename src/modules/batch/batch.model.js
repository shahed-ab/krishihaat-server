import mongoose from 'mongoose';
import { CROP_CATEGORIES } from '../crop/crop.model.js';

export const BATCH_STATUSES = ['open', 'dispatched', 'delivered', 'cancelled'];

const batchSchema = new mongoose.Schema(
  {
    cropId: { type: mongoose.Schema.Types.ObjectId, ref: 'Crop', required: true },
    cropName: { type: String, required: true, trim: true },
    category: { type: String, required: true, enum: CROP_CATEGORIES },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    image: { type: String, default: '', trim: true },
    district: { type: String, required: true, trim: true },
    harvestDate: { type: Date, required: true },
    totalKg: { type: Number, required: true, min: 1 },
    availableKg: { type: Number, required: true, min: 0 },
    pricePerKg: { type: Number, required: true, min: 1 },
    minOrderKg: { type: Number, required: true, min: 1 },
    deliveryCharge: { type: Number, required: true, min: 0 },
    status: { type: String, enum: BATCH_STATUSES, default: 'open' },
    operatorName: { type: String, required: true, trim: true },
    operatorEmail: { type: String, required: true, lowercase: true, trim: true },
    farmName: { type: String, default: '', trim: true },
  },
  {
    collection: 'batches',
    timestamps: true,
    versionKey: false,
  }
);

batchSchema.index({ status: 1, category: 1, district: 1 });
batchSchema.index({ operatorEmail: 1 });
batchSchema.index({ cropId: 1 });

export const Batch = mongoose.models.Batch || mongoose.model('Batch', batchSchema);
