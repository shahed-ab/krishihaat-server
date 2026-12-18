import { createRemoteJWKSet, jwtVerify } from 'jose';
import { ApiError } from '../utils/ApiError.js';

let cachedJwksUrl = null;
let cachedJwks = null;

function getJwks() {
  const jwksUrl = process.env.AUTH_JWKS_URL;
  if (!jwksUrl) {
    throw new ApiError(500, 'AUTH_JWKS_URL is not configured');
  }
  if (!cachedJwks || cachedJwksUrl !== jwksUrl) {
    cachedJwksUrl = jwksUrl;
    cachedJwks = createRemoteJWKSet(new URL(jwksUrl));
  }
  return cachedJwks;
}

export async function verifyToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new ApiError(401, 'Authentication token required');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new ApiError(401, 'Authentication token required');
    }

    const verifyOptions = {};
    if (process.env.AUTH_ISSUER) {
      verifyOptions.issuer = process.env.AUTH_ISSUER;
    }

    const { payload } = await jwtVerify(token, getJwks(), verifyOptions);
    if (!payload?.email) {
      throw new ApiError(401, 'Invalid token payload');
    }

    req.user = { email: String(payload.email).toLowerCase() };
    next();
  } catch (err) {
    if (err instanceof ApiError) {
      return next(err);
    }
    return next(new ApiError(401, 'Invalid or expired token'));
  }
}
