import * as authService from '../services/auth.service.js';
import { registerDeviceToken, removeDeviceToken } from '../services/notification.service.js';
import { sendResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const getMeta = (req) => ({
  ip: req.ip || '',
  userAgent: req.headers['user-agent'] || '',
});

export const registerYouth = asyncHandler(async (req, res) => {
  const payload = {
    ...req.body,
    casteCertificate: req.body.casteCertificate || req.body.stCertificate,
  };
  const result = await authService.registerYouth(payload, getMeta(req));
  return sendResponse(res, {
    statusCode: 201,
    message: 'Youth registration completed successfully',
    data: result,
  });
});

export const sendOtp = asyncHandler(async (req, res) => {
  const result = await authService.sendMobileOtp(req.body);
  return sendResponse(res, { message: 'OTP sent successfully', data: result });
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const result = await authService.verifyMobileOtp(req.body);
  return sendResponse(res, { message: 'OTP verified successfully', data: result });
});

export const loginWithPassword = asyncHandler(async (req, res) => {
  const result = await authService.loginWithPassword(req.body, getMeta(req));
  return sendResponse(res, { message: 'Logged in successfully', data: result });
});

export const loginWithOtp = asyncHandler(async (req, res) => {
  const result = await authService.loginWithOtp(req.body, getMeta(req));
  return sendResponse(res, { message: 'Logged in successfully', data: result });
});

export const refreshToken = asyncHandler(async (req, res) => {
  const result = await authService.refreshAuthTokens(req.body.refreshToken, getMeta(req));
  return sendResponse(res, { message: 'Tokens refreshed successfully', data: result });
});

export const logout = asyncHandler(async (req, res) => {
  const result = await authService.logout({
    refreshToken: req.body?.refreshToken,
    userId: req.user?.id,
    allSessions: req.body?.allSessions,
  });
  return sendResponse(res, { message: 'Logged out successfully', data: result });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const result = await authService.forgotPassword(req.body);
  return sendResponse(res, { message: 'Password reset OTP sent successfully', data: result });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const result = await authService.resetPassword(req.body);
  return sendResponse(res, { message: 'Password reset successfully', data: result });
});

export const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await authService.getMyProfile(req.user.id);
  return sendResponse(res, { message: 'Profile fetched successfully', data: profile });
});

export const updateMyProfile = asyncHandler(async (req, res) => {
  const profile = await authService.updateMyProfile(req.user.id, req.body);
  return sendResponse(res, { message: 'Profile updated successfully', data: profile });
});

export const updateNotificationPreferences = asyncHandler(async (req, res) => {
  const prefs = await authService.updateNotificationPreferences(req.user.id, req.body);
  return sendResponse(res, {
    message: 'Notification preferences updated successfully',
    data: prefs,
  });
});

export const registerMyDeviceToken = asyncHandler(async (req, res) => {
  const data = await registerDeviceToken(req.user.id, req.body.token);
  return sendResponse(res, { message: 'Device token registered successfully', data });
});

export const removeMyDeviceToken = asyncHandler(async (req, res) => {
  const data = await removeDeviceToken(req.user.id, req.body.token);
  return sendResponse(res, { message: 'Device token removed successfully', data });
});
