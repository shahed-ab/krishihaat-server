import { asyncHandler } from '../../utils/asyncHandler.js';
import { getUserByEmail } from './user.service.js';

export const getMe = asyncHandler(async (req, res) => {
  const user = await getUserByEmail(req.user.email);
  res.json(user);
});
