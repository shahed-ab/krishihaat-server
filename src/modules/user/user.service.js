import { User } from './user.model.js';
import { ApiError } from '../../utils/ApiError.js';

export async function getUserByEmail(email) {
  const user = await User.findOne({ email: String(email).toLowerCase() }).lean();
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  return { ...user, _id: user._id.toString() };
}
