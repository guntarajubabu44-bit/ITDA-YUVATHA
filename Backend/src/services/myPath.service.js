import mongoose from 'mongoose';
import crypto from 'node:crypto';
import { CvShare } from '../models/CvShare.model.js';
import { Opportunity } from '../models/Opportunity.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { calculateAgeFromDob } from '../utils/age.js';

export async function getSaved(userId) {
  const user = await User.findById(userId).select('savedOpportunities').populate({
    path: 'savedOpportunities',
    select: 'title description type category lastDate status location eligibility',
  }).lean();
  if (!user) throw new ApiError(404, 'User profile not found');
  return { items: (user.savedOpportunities || []).filter(Boolean) };
}

export async function addSaved(userId, opportunityId) {
  if (!mongoose.isValidObjectId(opportunityId)) throw new ApiError(400, 'Invalid opportunity id');
  if (!(await Opportunity.exists({ _id: opportunityId }))) throw new ApiError(404, 'Opportunity not found');
  await User.updateOne({ _id: userId }, { $addToSet: { savedOpportunities: opportunityId } });
  return { saved: true, opportunityId };
}

export async function removeSaved(userId, opportunityId) {
  if (!mongoose.isValidObjectId(opportunityId)) throw new ApiError(400, 'Invalid opportunity id');
  await User.updateOne({ _id: userId }, { $pull: { savedOpportunities: opportunityId } });
  return { saved: false, opportunityId };
}

export async function updateReminderPreferences(userId, preferences) {
  const updates = {};
  for (const field of ['threeDay', 'oneDay']) {
    if (typeof preferences[field] === 'boolean') updates[`reminderPreferences.${field}`] = preferences[field];
  }
  const user = await User.findByIdAndUpdate(userId, { $set: updates }, { new: true }).select('reminderPreferences').lean();
  if (!user) throw new ApiError(404, 'User profile not found');
  return user.reminderPreferences;
}

export async function getReminderPreferences(userId) {
  const user = await User.findById(userId).select('reminderPreferences').lean();
  if (!user) throw new ApiError(404, 'User profile not found');
  return { threeDay: user.reminderPreferences?.threeDay ?? true, oneDay: user.reminderPreferences?.oneDay ?? true };
}

export async function getCv(userId) {
  const user = await User.findById(userId).select('fullName dob gender itda educationQualification interestedTrainings interestedJobs interestedExams skills experience language').populate('itda', 'name nameTe').lean();
  if (!user) throw new ApiError(404, 'User profile not found');
  const { fullName, dob, gender, itda, educationQualification, interestedTrainings, interestedJobs, interestedExams, skills, experience, language } = user;
  const age = calculateAgeFromDob(dob);
  return { fullName, age, gender, itda: itda?.name || '', educationQualification, interests: [...new Set([...(interestedTrainings || []), ...(interestedJobs || []), ...(interestedExams || [])])], skills: skills || [], experience: experience?.description || '', language };
}

export async function createCvShare(userId, expiresInDays = 7) {
  const publicId = crypto.randomBytes(24).toString('base64url');
  const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);
  await CvShare.create({ publicId, user: userId, expiresAt });
  return { publicId, expiresAt };
}

export async function listCvShares(userId) {
  return CvShare.find({ user: userId, revokedAt: null, expiresAt: { $gt: new Date() } }).select('publicId expiresAt').sort({ createdAt: -1 }).lean();
}

export async function revokeCvShare(userId, publicId) {
  const share = await CvShare.findOneAndUpdate({ user: userId, publicId, revokedAt: null }, { $set: { revokedAt: new Date() } }, { new: true });
  if (!share) throw new ApiError(404, 'Active CV share not found');
  return { revoked: true, publicId };
}

export async function getPublicCv(publicId) {
  const share = await CvShare.findOne({ publicId, revokedAt: null, expiresAt: { $gt: new Date() } }).select('user').lean();
  if (!share) throw new ApiError(404, 'This CV link has expired or was revoked');
  return getCv(share.user);
}
