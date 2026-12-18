import { User } from '../modules/user/user.model.js';
import { ApiError } from '../utils/ApiError.js';

function createRoleMiddleware(allowedRole, { requireVerified = false } = {}) {
  return async (req, res, next) => {
    try {
      if (!req.user?.email) {
        throw new ApiError(401, 'Authentication required');
      }

      const dbUser = await User.findOne({ email: req.user.email }).lean();
      if (!dbUser) {
        throw new ApiError(401, 'User account not found');
      }

      if (dbUser.role !== allowedRole) {
        throw new ApiError(403, `Forbidden: ${allowedRole} access required`);
      }

      if (requireVerified && !dbUser.isVerified) {
        throw new ApiError(403, 'Operator not verified');
      }

      req.dbUser = { ...dbUser, _id: dbUser._id.toString() };
      next();
    } catch (err) {
      next(err);
    }
  };
}

export const verifyUser = createRoleMiddleware('user');
export const verifyOperator = createRoleMiddleware('operator');
export const verifyVerifiedOperator = createRoleMiddleware('operator', {
  requireVerified: true,
});
export const verifyAdmin = createRoleMiddleware('admin');
