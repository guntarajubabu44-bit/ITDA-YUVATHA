import * as eligibilityService from '../services/eligibility.service.js';
import { sendResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const getParams = (req) => req.validated?.params || req.params;

export const previewEligibilityPayload = asyncHandler(async (req, res) => {
  const result = await eligibilityService.previewEligibleYouth(req.body, {
    itdaScope: req.itdaScope,
  });
  return sendResponse(res, {
    message: 'Eligibility preview computed successfully',
    data: result,
  });
});

export const previewEligibilityByOpportunityId = asyncHandler(async (req, res) => {
  const result = await eligibilityService.previewOpportunityEligibilityById(getParams(req).id, {
    itdaScope: req.itdaScope,
  });
  return sendResponse(res, {
    message: 'Opportunity eligibility preview computed successfully',
    data: result,
  });
});
