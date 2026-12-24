import * as applicationService from '../services/application.service.js';
import { sendResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const getQuery = (req) => req.validated?.query || req.query;
const getParams = (req) => req.validated?.params || req.params;

// Youth handlers
export const applyToOpportunity = asyncHandler(async (req, res) => {
  const application = await applicationService.applyToOpportunity(
    getParams(req).opportunityId,
    req.user.id,
    req.body
  );
  return sendResponse(res, {
    statusCode: 201,
    message: 'Application submitted successfully',
    data: application,
  });
});

export const listMyApplications = asyncHandler(async (req, res) => {
  const result = await applicationService.listMyApplications(req.user.id, getQuery(req));
  return sendResponse(res, { message: 'Applications fetched successfully', data: result });
});

export const getMyApplicationById = asyncHandler(async (req, res) => {
  const application = await applicationService.getMyApplicationById(getParams(req).id, req.user.id);
  return sendResponse(res, { message: 'Application fetched successfully', data: application });
});

export const withdrawMyApplication = asyncHandler(async (req, res) => {
  const application = await applicationService.withdrawMyApplication(
    getParams(req).id,
    req.user.id,
    req.body
  );
  return sendResponse(res, { message: 'Application withdrawn successfully', data: application });
});

// Admin handlers
export const listOpportunityApplicants = asyncHandler(async (req, res) => {
  const result = await applicationService.listOpportunityApplicants(
    getParams(req).opportunityId,
    getQuery(req),
    req.itdaScope
  );
  return sendResponse(res, { message: 'Applicants fetched successfully', data: result });
});

export const updateApplicationStatus = asyncHandler(async (req, res) => {
  const updated = await applicationService.updateApplicationStatus(
    getParams(req).id,
    req.body,
    req.user,
    req.itdaScope
  );
  return sendResponse(res, { message: 'Application status updated successfully', data: updated });
});

export const bulkUpdateApplicationStatus = asyncHandler(async (req, res) => {
  const result = await applicationService.bulkUpdateApplicationStatus(
    getParams(req).opportunityId,
    req.body,
    req.user,
    req.itdaScope
  );
  return sendResponse(res, {
    message: 'Bulk application status updated successfully',
    data: result,
  });
});

export const exportOpportunityApplicantsReport = asyncHandler(async (req, res) => {
  const { filename, contentType, csv } = await applicationService.exportOpportunityApplicantsReport(
    getParams(req).opportunityId,
    getQuery(req),
    req.itdaScope
  );
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(csv);
});
