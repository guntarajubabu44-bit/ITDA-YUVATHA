import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Verifies the Bearer JWT access token and attaches req.user.
 * If the user exists in MongoDB and is disabled (isActive: false), denies access.
 */
export async function authenticate(req, _res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new ApiError(401, 'Authentication required'));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new ApiError(401, 'Authentication token missing'));
  }

  try {
    const payload = jwt.verify(token, env.jwt.accessSecret);
    const userId = payload.sub || payload.id;

    if (
      mongoose.connection.readyState === 1 &&
      userId &&
      mongoose.Types.ObjectId.isValid(String(userId))
    ) {
      const dbUser = await User.findById(userId).select('isActive role itda').lean();
      if (dbUser) {
        if (!dbUser.isActive) {
          return next(new ApiError(403, 'User account is disabled'));
        }
        req.user = {
          id: String(dbUser._id),
          role: dbUser.role,
          itdaId: dbUser.itda ? String(dbUser.itda) : null,
        };
        return next();
      }
    }

    req.user = {
      id: userId,
      role: payload.role,
      itdaId: payload.itdaId || null,
    };
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return next(new ApiError(401, 'Access token has expired'));
    }
    return next(new ApiError(401, 'Invalid access token'));
  }
}

/**
 * Restricts route access to users possessing one of the specified roles.
 */
export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to perform this action'));
    }

    return next();
  };
}
