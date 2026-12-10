import * as analyticsService from '../services/analytics.service.js';
import { exportAnalyticsReport } from '../services/reportExport.service.js';
import { sendResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const getQuery = (req) => req.validated?.query || req.query;

export const getDashboardOverview = asyncHandler(async (req, res) => {
  const data = await analyticsService.getDashboardOverview(getQuery(req), req.itdaScope);
  return sendResponse(res, { message: 'Dashboard analytics fetched successfully', data });
});

export const getYouthDemographics = asyncHandler(async (req, res) => {
  const data = await analyticsService.getYouthDemographics(getQuery(req), req.itdaScope);
  return sendResponse(res, { message: 'Youth demographics fetched successfully', data });
});

export const getOpportunitiesSummary = asyncHandler(async (req, res) => {
  const data = await analyticsService.getOpportunitiesSummary(getQuery(req), req.itdaScope);
  return sendResponse(res, { message: 'Opportunities summary fetched successfully', data });
});

export const getApplicationsFunnel = asyncHandler(async (req, res) => {
  const data = await analyticsService.getApplicationsFunnel(getQuery(req), req.itdaScope);
  return sendResponse(res, { message: 'Applications funnel fetched successfully', data });
});

export const getNotificationDeliveryAnalytics = asyncHandler(async (req, res) => {
  const data = await analyticsService.getNotificationDeliveryAnalytics(
    getQuery(req),
    req.itdaScope
  );
  return sendResponse(res, {
    message: 'Notification delivery analytics fetched successfully',
    data,
  });
});

export const getPlacementStatistics = asyncHandler(async (req, res) => {
  const data = await analyticsService.getPlacementStatistics(getQuery(req), req.itdaScope);
  return sendResponse(res, { message: 'Placement statistics fetched successfully', data });
});

export const downloadReport = asyncHandler(async (req, res) => {
  const query = getQuery(req);
  const { filename, contentType, buffer } = await exportAnalyticsReport({
    format: query.format,
    type: query.type,
    query,
    itdaScope: req.itdaScope,
  });

  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(buffer);
});
