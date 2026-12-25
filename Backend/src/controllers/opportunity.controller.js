import * as opportunityService from '../services/opportunity.service.js';
import { sendResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const getQuery = (req) => req.validated?.query || req.query;
const getParams = (req) => req.validated?.params || req.params;

export const listPublicOpportunities = asyncHandler(async (req, res) => {
  const result = await opportunityService.listPublicOpportunities(getQuery(req));
  return sendResponse(res, { message: 'Opportunities fetched successfully', data: result });
});

export const getPublicOpportunityById = asyncHandler(async (req, res) => {
  const opportunity = await opportunityService.getPublicOpportunityById(getParams(req).id);
  return sendResponse(res, { message: 'Opportunity fetched successfully', data: opportunity });
});

export const getOpportunityEligibility = asyncHandler(async (req, res) => {
  const result = await opportunityService.getUserOpportunityEligibility(getParams(req).id, req.user.id);
  return sendResponse(res, { message: 'Eligibility checked successfully', data: result });
});

export const getPublicEligibilityCount = asyncHandler(async (req, res) => {
  const query = req.validated?.query || req.query;
  const count = await opportunityService.countPublicEligibleOpportunities(query);
  return sendResponse(res, { message: 'Matching opportunity count fetched successfully', data: { count } });
});

export const reportOpportunity = asyncHandler(async (req, res) => {
  const result = await opportunityService.reportOpportunity(getParams(req).id, req.body, req.user || null);
  return sendResponse(res, { statusCode: 201, message: 'Notice report received', data: result });
});

export const listRecommendedOpportunities = asyncHandler(async (req, res) => {
  const result = await opportunityService.listRecommendedOpportunities(req.user, getQuery(req));
  return sendResponse(res, {
    message: 'Recommended opportunities fetched successfully',
    data: result,
  });
});

export const listPersonalizedFeed = asyncHandler(async (req, res) => {
  const result = await opportunityService.listPersonalizedFeed(req.user, getQuery(req));
  return sendResponse(res, { message: 'Personalized feed fetched successfully', data: result });
});

export const listAdminOpportunities = asyncHandler(async (req, res) => {
  const result = await opportunityService.listAdminOpportunities(getQuery(req), req.itdaScope);
  return sendResponse(res, { message: 'Admin opportunities fetched successfully', data: result });
});

export const getAdminOpportunityById = asyncHandler(async (req, res) => {
  const opportunity = await opportunityService.getAdminOpportunityById(
    getParams(req).id,
    req.itdaScope
  );
  return sendResponse(res, { message: 'Opportunity fetched successfully', data: opportunity });
});

export const createOpportunity = asyncHandler(async (req, res) => {
  const opportunity = await opportunityService.createOpportunity(
    req.body,
    req.user,
    req.files || [],
    req.itdaScope
  );
  return sendResponse(res, {
    statusCode: 201,
    message: 'Opportunity created successfully',
    data: opportunity,
  });
});

export const updateOpportunity = asyncHandler(async (req, res) => {
  const opportunity = await opportunityService.updateOpportunity(
    getParams(req).id,
    req.body,
    req.user,
    req.itdaScope
  );
  return sendResponse(res, { message: 'Opportunity updated successfully', data: opportunity });
});

export const updateOpportunityStatus = asyncHandler(async (req, res) => {
  const opportunity = await opportunityService.updateOpportunityStatus(
    getParams(req).id,
    req.body.status,
    req.user,
    req.itdaScope
  );
  return sendResponse(res, {
    message: 'Opportunity status updated successfully',
    data: opportunity,
  });
});

export const addOpportunityAttachments = asyncHandler(async (req, res) => {
  const opportunity = await opportunityService.addOpportunityAttachments(
    getParams(req).id,
    req.files || [],
    req.user,
    req.itdaScope
  );
  return sendResponse(res, {
    statusCode: 201,
    message: 'PDF attachments uploaded successfully',
    data: opportunity,
  });
});

export const removeOpportunityAttachment = asyncHandler(async (req, res) => {
  const { id, attachmentId } = getParams(req);
  const opportunity = await opportunityService.removeOpportunityAttachment(
    id,
    attachmentId,
    req.user,
    req.itdaScope
  );
  return sendResponse(res, {
    message: 'Attachment removed successfully',
    data: opportunity,
  });
});

export const deleteOpportunity = asyncHandler(async (req, res) => {
  await opportunityService.deleteOpportunity(getParams(req).id, req.user, req.itdaScope);
  return sendResponse(res, { message: 'Opportunity deleted successfully', data: null });
});
