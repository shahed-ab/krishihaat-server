import mongoose from 'mongoose';

export const USER_ROLES = ['user', 'operator', 'admin'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: '' },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    image: { type: String, default: '' },
    role: { type: String, enum: USER_ROLES, default: 'user' },
    phone: { type: String, default: '', trim: true },
    district: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    farmName: { type: String, default: '', trim: true },
    isVerified: { type: Boolean, default: false },
    emailVerified: { type: Boolean, default: false },
  },
  {
    collection: 'user',
    strict: false,
    timestamps: true,
    versionKey: false,
  }
);

export const User = mongoose.models.User || mongoose.model('User', userSchema);
