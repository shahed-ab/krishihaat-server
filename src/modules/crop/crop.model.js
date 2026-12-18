import mongoose from 'mongoose';

export const CROP_CATEGORIES = [
  'Fruit',
  'Vegetable',
  'Rice & Grain',
  'Fish',
  'Honey & Dairy',
  'Spice',
];

const cropSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    category: { type: String, required: true, enum: CROP_CATEGORIES },
    image: { type: String, default: '', trim: true },
    season: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    isActive: { type: Boolean, default: true },
  },
  {
    collection: 'crops',
    timestamps: true,
    versionKey: false,
  }
);

export const Crop = mongoose.models.Crop || mongoose.model('Crop', cropSchema);
