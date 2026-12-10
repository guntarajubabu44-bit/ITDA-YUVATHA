import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { ROLES } from '../constants/roles.js';
import { User } from '../models/User.model.js';

/**
 * Idempotently seeds the initial Super Admin account using bcrypt password hashing.
 */
export async function seedSuperAdmin() {
  const { fullName, mobile, email, password } = env.superAdmin;
  const passwordHash = await bcrypt.hash(password, 10);

  const existing = await User.findOne({
    $or: [{ role: ROLES.SUPER_ADMIN }, { mobile }, { email: email.toLowerCase() }],
  })
    .select('_id role mobile email')
    .lean();

  if (existing) {
    const updated = await User.findByIdAndUpdate(
      existing._id,
      {
        $set: {
          fullName,
          mobile,
          email: email.toLowerCase(),
          role: ROLES.SUPER_ADMIN,
          designation: 'State Super Administrator',
          isActive: true,
          isVerified: true,
          passwordHash,
        },
      },
      { new: true }
    )
      .select('_id fullName mobile email role isActive')
      .lean();

    logger.info('Super Admin account ensured (updated existing)', {
      id: String(updated._id),
      mobile: updated.mobile,
    });
    return updated;
  }

  const created = await User.create({
    fullName,
    mobile,
    email: email.toLowerCase(),
    passwordHash,
    role: ROLES.SUPER_ADMIN,
    designation: 'State Super Administrator',
    isActive: true,
    isVerified: true,
  });

  logger.info('Super Admin account seeded', {
    id: String(created._id),
    mobile: created.mobile,
  });

  return User.findById(created._id).select('_id fullName mobile email role isActive').lean();
}
