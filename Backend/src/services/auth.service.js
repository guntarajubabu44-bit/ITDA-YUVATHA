import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ROLES } from '../constants/roles.js';
import { District } from '../models/District.model.js';
import { Itda } from '../models/Itda.model.js';
import { Mandal } from '../models/Mandal.model.js';
import { Otp } from '../models/Otp.model.js';
import { RefreshToken } from '../models/RefreshToken.model.js';
import { User } from '../models/User.model.js';
import { Village } from '../models/Village.model.js';
import { ApiError } from '../utils/ApiError.js';
import { calculateAgeFromDob } from '../utils/age.js';
import { encryptSensitive, hashToken, safeCompareHashes } from '../utils/crypto.js';
import { sendSms } from './notifications/channelProviders.js';

const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const REFRESH_TTL_FALLBACK_MS = 7 * 24 * 60 * 60 * 1000;

const SAFE_PROFILE_POPULATE = [
  { path: 'itda', select: 'name nameTe code' },
  { path: 'district', select: 'name nameTe code' },
  { path: 'mandal', select: 'name nameTe code' },
  { path: 'village', select: 'name nameTe code' },
];

function computeRefreshExpiryDate(refreshTokenJwt) {
  const decoded = jwt.decode(refreshTokenJwt);
  if (decoded?.exp) {
    return new Date(decoded.exp * 1000);
  }
  return new Date(Date.now() + REFRESH_TTL_FALLBACK_MS);
}

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      itdaId: user.itda?._id ? String(user.itda._id) : user.itda ? String(user.itda) : null,
    },
    env.jwt.accessSecret,
    { expiresIn: env.jwt.accessExpiresIn }
  );
}

function signRefreshToken(user, family) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      family,
      jti: crypto.randomBytes(12).toString('hex'),
    },
    env.jwt.refreshSecret,
    { expiresIn: env.jwt.refreshExpiresIn }
  );
}

async function issueAuthSession(user, { ip = '', userAgent = '', family = null } = {}) {
  const tokenFamily = family || crypto.randomBytes(16).toString('hex');
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user, tokenFamily);

  await RefreshToken.create({
    user: user._id,
    tokenHash: hashToken(refreshToken),
    family: tokenFamily,
    expiresAt: computeRefreshExpiryDate(refreshToken),
    ip,
    userAgent: String(userAgent || '').slice(0, 200),
  });

  return { accessToken, refreshToken };
}

async function fetchSafeUserProfile(userId) {
  let query = User.findById(userId).select('-passwordHash -aadhaar');
  for (const pop of SAFE_PROFILE_POPULATE) {
    query = query.populate(pop);
  }
  const doc = await query.lean();
  if (!doc) return null;
  return {
    ...doc,
    age: calculateAgeFromDob(doc.dob),
  };
}

async function validateLocationReferences({ itda, district, mandal, village }) {
  let resolvedDistrict = district || null;

  if (itda) {
    const itdaDoc = await Itda.findById(itda).select('_id district').lean();
    if (!itdaDoc) throw new ApiError(404, 'Selected ITDA not found');
    if (!resolvedDistrict) {
      resolvedDistrict = itdaDoc.district;
    }
  }

  if (resolvedDistrict) {
    const exists = await District.exists({ _id: resolvedDistrict });
    if (!exists) throw new ApiError(404, 'Selected district not found');
  }

  if (mandal) {
    const exists = await Mandal.exists({ _id: mandal });
    if (!exists) throw new ApiError(404, 'Selected mandal not found');
  }

  if (village) {
    const exists = await Village.exists({ _id: village });
    if (!exists) throw new ApiError(404, 'Selected village not found');
  }

  return resolvedDistrict;
}

function assertYouthAgeWithinRange(dob) {
  const age = calculateAgeFromDob(dob);
  if (age === null || age < 18 || age > 30) {
    throw new ApiError(
      400,
      'Youth registration is restricted to ages 18–30 (calculated from date of birth)'
    );
  }
  return age;
}

// ============================================================================
// OTP Send & Verify
// ============================================================================
export async function sendMobileOtp({ mobile, purpose = 'login' }) {
  const now = new Date();
  const latest = await Otp.findOne({ mobile, purpose }).sort({ createdAt: -1 }).lean();

  if (latest && latest.lastSentAt) {
    const elapsedMs = now.getTime() - new Date(latest.lastSentAt).getTime();
    if (elapsedMs < OTP_RESEND_COOLDOWN_MS) {
      const retryAfterSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsedMs) / 1000);
      throw new ApiError(
        429,
        `Please wait ${retryAfterSeconds} seconds before requesting a new OTP`
      );
    }
  }

  const otpCode = String(crypto.randomInt(100000, 1000000));
  const otpHash = hashToken(`${mobile}:${purpose}:${otpCode}`);
  const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);

  await Otp.create({
    mobile,
    purpose,
    otpHash,
    attempts: 0,
    maxAttempts: OTP_MAX_ATTEMPTS,
    lastSentAt: now,
    expiresAt,
  });

  await sendSms({
    to: mobile,
    message: `YUVATHA AP: Your OTP for ${purpose.replace('_', ' ')} is ${otpCode}. Valid for 5 minutes.`,
  });

  return {
    mobile,
    purpose,
    expiresInSeconds: OTP_EXPIRY_MS / 1000,
    cooldownSeconds: OTP_RESEND_COOLDOWN_MS / 1000,
  };
}

export async function verifyMobileOtp({ mobile, purpose = 'login', otp }) {
  const now = new Date();
  const otpDoc = await Otp.findOne({
    mobile,
    purpose,
    consumedAt: null,
  }).sort({ createdAt: -1 });

  if (!otpDoc) {
    throw new ApiError(400, 'No active OTP found for this mobile number');
  }

  if (new Date(otpDoc.expiresAt) < now) {
    throw new ApiError(400, 'OTP has expired. Please request a new OTP');
  }

  if (otpDoc.attempts >= otpDoc.maxAttempts) {
    throw new ApiError(429, 'Maximum OTP verification attempts exceeded');
  }

  const candidateHash = hashToken(`${mobile}:${purpose}:${otp}`);
  if (!safeCompareHashes(candidateHash, otpDoc.otpHash)) {
    otpDoc.attempts += 1;
    await otpDoc.save();
    const remaining = Math.max(0, otpDoc.maxAttempts - otpDoc.attempts);
    throw new ApiError(400, `Invalid OTP. ${remaining} attempt(s) remaining`);
  }

  otpDoc.consumedAt = now;
  await otpDoc.save();

  await User.updateOne({ mobile }, { $set: { isVerified: true } });

  return {
    mobile,
    purpose,
    verified: true,
  };
}

// ============================================================================
// Youth Registration, Login, Refresh Rotation, Logout & Password Reset
// ============================================================================
export async function registerYouth(payload, meta = {}) {
  assertYouthAgeWithinRange(payload.dob);

  const dupConditions = [{ mobile: payload.mobile }];
  if (payload.email) {
    dupConditions.push({ email: payload.email.toLowerCase() });
  }
  const existing = await User.findOne({ $or: dupConditions }).select('_id').lean();
  if (existing) {
    throw new ApiError(409, 'A user with this mobile number or email is already registered');
  }

  const resolvedDistrict = await validateLocationReferences({
    itda: payload.itda,
    district: payload.district,
    mandal: payload.mandal,
    village: payload.village,
  });

  let isVerified = false;
  if (payload.otp) {
    await verifyMobileOtp({ mobile: payload.mobile, purpose: 'register', otp: payload.otp });
    isVerified = true;
  }

  const passwordHash = payload.password ? await bcrypt.hash(payload.password, 10) : undefined;
  const encryptedAadhaar = payload.aadhaar ? encryptSensitive(payload.aadhaar) : undefined;

  const created = await User.create({
    fullName: payload.fullName,
    dob: payload.dob,
    gender: payload.gender,
    mobile: payload.mobile,
    email: payload.email ? payload.email.toLowerCase() : undefined,
    passwordHash,
    casteCertificate: payload.casteCertificate || { number: '', verified: false },
    aadhaar: encryptedAadhaar,
    itda: payload.itda,
    district: resolvedDistrict,
    mandal: payload.mandal || null,
    village: payload.village || null,
    educationQualification: payload.educationQualification,
    interestedTrainings: payload.interestedTrainings || [],
    interestedJobs: payload.interestedJobs || [],
    interestedExams: payload.interestedExams || [],
    skills: payload.skills || [],
    experience: payload.experience || { years: 0, description: '' },
    notificationPreferences: payload.notificationPreferences,
    notificationConsent: {
      noticeVersion: 'notification-preferences-v1',
      smsGrantedAt: payload.notificationPreferences?.sms === true ? new Date() : null,
      whatsappGrantedAt: payload.notificationPreferences?.whatsapp === true ? new Date() : null,
      pushGrantedAt: payload.notificationPreferences?.push === true ? new Date() : null,
      emailGrantedAt: payload.notificationPreferences?.email === true ? new Date() : null,
    },
    language: payload.language || 'en',
    role: ROLES.YOUTH,
    isActive: true,
    isVerified,
    lastLoginAt: new Date(),
  });

  const [profile, tokens] = await Promise.all([
    fetchSafeUserProfile(created._id),
    issueAuthSession(created, meta),
  ]);

  return {
    user: profile,
    ...tokens,
  };
}

export async function loginWithPassword({ identifier, mobile, email, password }, meta = {}) {
  const lookupValue = (identifier || mobile || email || '').trim();
  const query = lookupValue.includes('@')
    ? { email: lookupValue.toLowerCase() }
    : { mobile: lookupValue };

  const user = await User.findOne(query).select('+passwordHash');
  if (!user || !user.passwordHash) {
    throw new ApiError(401, 'Invalid credentials');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'User account is disabled');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new ApiError(401, 'Invalid credentials');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const [profile, tokens] = await Promise.all([
    fetchSafeUserProfile(user._id),
    issueAuthSession(user, meta),
  ]);

  return {
    user: profile,
    ...tokens,
  };
}

export async function loginWithOtp({ mobile, otp }, meta = {}) {
  await verifyMobileOtp({ mobile, purpose: 'login', otp });

  const user = await User.findOne({ mobile });
  if (!user) {
    throw new ApiError(404, 'No account found for this mobile number');
  }
  if (!user.isActive) {
    throw new ApiError(403, 'User account is disabled');
  }

  user.isVerified = true;
  user.lastLoginAt = new Date();
  await user.save();

  const [profile, tokens] = await Promise.all([
    fetchSafeUserProfile(user._id),
    issueAuthSession(user, meta),
  ]);

  return {
    user: profile,
    ...tokens,
  };
}

export async function refreshAuthTokens(refreshToken, meta = {}) {
  let payload;
  try {
    payload = jwt.verify(refreshToken, env.jwt.refreshSecret);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const tokenHash = hashToken(refreshToken);
  const tokenDoc = await RefreshToken.findOne({ tokenHash });

  if (!tokenDoc) {
    throw new ApiError(401, 'Refresh token not recognized');
  }

  // Reuse detection: revoke entire token family if a rotated/revoked token is replayed
  if (tokenDoc.revokedAt) {
    await RefreshToken.updateMany(
      { family: tokenDoc.family, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new ApiError(401, 'Refresh token reuse detected. Session revoked');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    throw new ApiError(403, 'User account is inactive or unavailable');
  }

  const session = await issueAuthSession(user, {
    ...meta,
    family: tokenDoc.family,
  });

  tokenDoc.revokedAt = new Date();
  tokenDoc.replacedByTokenHash = hashToken(session.refreshToken);
  await tokenDoc.save();

  return session;
}

export async function logout({ refreshToken, userId, allSessions = false }) {
  const now = new Date();

  if (allSessions && userId) {
    await RefreshToken.updateMany({ user: userId, revokedAt: null }, { $set: { revokedAt: now } });
    return { revokedAll: true };
  }

  if (refreshToken) {
    await RefreshToken.updateOne(
      { tokenHash: hashToken(refreshToken), revokedAt: null },
      { $set: { revokedAt: now } }
    );
  }

  return { loggedOut: true };
}

export async function forgotPassword({ mobile }) {
  const user = await User.findOne({ mobile }).select('_id isActive').lean();
  if (!user) {
    throw new ApiError(404, 'No account found with this mobile number');
  }
  if (!user.isActive) {
    throw new ApiError(403, 'User account is disabled');
  }

  return sendMobileOtp({ mobile, purpose: 'reset_password' });
}

export async function resetPassword({ mobile, otp, newPassword }) {
  await verifyMobileOtp({ mobile, purpose: 'reset_password', otp });

  const user = await User.findOne({ mobile });
  if (!user) {
    throw new ApiError(404, 'No account found with this mobile number');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();

  // Revoke all existing refresh sessions on password reset
  await RefreshToken.updateMany(
    { user: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  return { passwordReset: true };
}

// ============================================================================
// Authenticated User Profile (/me)
// ============================================================================
export async function getMyProfile(userId) {
  const profile = await fetchSafeUserProfile(userId);
  if (!profile) {
    throw new ApiError(404, 'User profile not found');
  }
  return profile;
}

export async function updateMyProfile(userId, payload) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User profile not found');
  }

  if (payload.dob !== undefined) {
    assertYouthAgeWithinRange(payload.dob);
    user.dob = payload.dob;
  }

  if (payload.email && payload.email.toLowerCase() !== user.email) {
    const emailTaken = await User.exists({
      email: payload.email.toLowerCase(),
      _id: { $ne: userId },
    });
    if (emailTaken) {
      throw new ApiError(409, 'Email is already in use by another account');
    }
    user.email = payload.email.toLowerCase();
  }

  if (payload.itda || payload.district || payload.mandal || payload.village) {
    const resolvedDistrict = await validateLocationReferences({
      itda: payload.itda || user.itda,
      district: payload.district,
      mandal: payload.mandal,
      village: payload.village,
    });
    if (payload.itda) user.itda = payload.itda;
    if (resolvedDistrict) user.district = resolvedDistrict;
    if (payload.mandal !== undefined) user.mandal = payload.mandal;
    if (payload.village !== undefined) user.village = payload.village;
  }

  if (payload.aadhaar !== undefined) {
    user.aadhaar = payload.aadhaar ? encryptSensitive(payload.aadhaar) : undefined;
  }

  const simpleFields = [
    'fullName',
    'gender',
    'educationQualification',
    'interestedTrainings',
    'interestedJobs',
    'interestedExams',
    'skills',
    'experience',
    'language',
  ];

  for (const field of simpleFields) {
    if (payload[field] !== undefined) {
      user[field] = payload[field];
    }
  }

  if (payload.casteCertificate) {
    user.casteCertificate = {
      number: payload.casteCertificate.number ?? user.casteCertificate?.number ?? '',
      verified: user.casteCertificate?.verified ?? false,
    };
  }

  await user.save();
  return fetchSafeUserProfile(userId);
}

export async function updateNotificationPreferences(userId, prefs) {
  const updates = {};
  for (const key of ['web', 'sms', 'whatsapp', 'email', 'push']) {
    if (typeof prefs[key] === 'boolean') {
      updates[`notificationPreferences.${key}`] = prefs[key];
      if (key !== 'web') {
        updates[`notificationConsent.${key}GrantedAt`] = prefs[key] ? new Date() : null;
        if (prefs[key]) updates['notificationConsent.noticeVersion'] = 'notification-preferences-v1';
      }
    }
  }
  if (prefs.quietHours) {
    for (const key of ['enabled', 'startHour', 'endHour', 'timezone']) {
      if (prefs.quietHours[key] !== undefined) updates[`notificationQuietHours.${key}`] = prefs.quietHours[key];
    }
  }
  if (prefs.digest) updates.notificationDigest = prefs.digest;

  const updated = await User.findByIdAndUpdate(userId, { $set: updates }, { new: true })
    .select('_id notificationPreferences notificationConsent notificationQuietHours notificationDigest')
    .lean();

  if (!updated) {
    throw new ApiError(404, 'User profile not found');
  }

  return { ...updated.notificationPreferences, quietHours: updated.notificationQuietHours, digest: updated.notificationDigest };
}
