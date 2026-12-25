import * as notificationService from '../services/notification.service.js';
import { sendResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const getQuery = (req) => req.validated?.query || req.query;
const getParams = (req) => req.validated?.params || req.params;

export const listMyNotifications = asyncHandler(async (req, res) => {
  const result = await notificationService.listUserNotifications(req.user.id, getQuery(req));
  return sendResponse(res, { message: 'Notifications fetched successfully', data: result });
});

export const getUnreadCount = asyncHandler(async (req, res) => {
  const data = await notificationService.getUnreadNotificationCount(req.user.id);
  return sendResponse(res, { message: 'Unread notification count fetched', data });
});

export const markAsRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markNotificationRead(
    getParams(req).id,
    req.user.id
  );
  return sendResponse(res, { message: 'Notification marked as read', data: notification });
});

export const markAsUnread = asyncHandler(async (req, res) => {
  const notification = await notificationService.markNotificationUnread(
    getParams(req).id,
    req.user.id
  );
  return sendResponse(res, { message: 'Notification marked as unread', data: notification });
});

export const deleteMyNotification = asyncHandler(async (req, res) => {
  const result = await notificationService.deleteUserNotification(getParams(req).id, req.user.id);
  return sendResponse(res, { message: 'Notification deleted', data: result });
});

export const markAllAsRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markAllNotificationsRead(req.user.id);
  return sendResponse(res, { message: 'All notifications marked as read', data });
});

export const getDeliveryReport = asyncHandler(async (req, res) => {
  const report = await notificationService.getOpportunityDeliveryReport(
    getParams(req).id,
    req.itdaScope
  );
  return sendResponse(res, { message: 'Notification delivery report fetched', data: report });
});

export const resendFailed = asyncHandler(async (req, res) => {
  const result = await notificationService.resendFailedNotifications(getParams(req).id, {
    channel: req.body?.channel,
    itdaScope: req.itdaScope,
  });
  return sendResponse(res, { message: 'Failed notifications re-queued', data: result });
});

export const registerDeviceToken = asyncHandler(async (req, res) => {
  const data = await notificationService.registerDeviceToken(req.user.id, req.body.token);
  return sendResponse(res, { message: 'Device token registered successfully', data });
});

export const removeDeviceToken = asyncHandler(async (req, res) => {
  const data = await notificationService.removeDeviceToken(req.user.id, req.body.token);
  return sendResponse(res, { message: 'Device token removed successfully', data });
});
