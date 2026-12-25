import * as locationService from '../services/location.service.js';
import { sendResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const getQuery = (req) => req.validated?.query || req.query;
const getParams = (req) => req.validated?.params || req.params;

// Districts
export const listDistricts = asyncHandler(async (req, res) => {
  const result = await locationService.listDistricts(getQuery(req));
  return sendResponse(res, { message: 'Districts fetched successfully', data: result });
});

export const getDistrictById = asyncHandler(async (req, res) => {
  const district = await locationService.getDistrictById(getParams(req).id);
  return sendResponse(res, { message: 'District fetched successfully', data: district });
});

export const listItdasByDistrict = asyncHandler(async (req, res) => {
  const result = await locationService.listItdasByDistrict(getParams(req).id, getQuery(req));
  return sendResponse(res, { message: 'ITDAs fetched successfully', data: result });
});

export const createDistrict = asyncHandler(async (req, res) => {
  const district = await locationService.createDistrict(req.body);
  return sendResponse(res, {
    statusCode: 201,
    message: 'District created successfully',
    data: district,
  });
});

export const updateDistrict = asyncHandler(async (req, res) => {
  const district = await locationService.updateDistrict(getParams(req).id, req.body);
  return sendResponse(res, { message: 'District updated successfully', data: district });
});

export const deleteDistrict = asyncHandler(async (req, res) => {
  await locationService.deleteDistrict(getParams(req).id);
  return sendResponse(res, { message: 'District deleted successfully', data: null });
});

// ITDAs
export const listItdas = asyncHandler(async (req, res) => {
  const result = await locationService.listItdas(getQuery(req));
  return sendResponse(res, { message: 'ITDAs fetched successfully', data: result });
});

export const searchItdas = asyncHandler(async (req, res) => {
  const result = await locationService.searchItdas(getQuery(req));
  return sendResponse(res, { message: 'ITDAs fetched successfully', data: result });
});

export const getItdaById = asyncHandler(async (req, res) => {
  const itda = await locationService.getItdaById(getParams(req).id);
  return sendResponse(res, { message: 'ITDA fetched successfully', data: itda });
});

export const listMandalsByItda = asyncHandler(async (req, res) => {
  const result = await locationService.listMandalsByItda(getParams(req).id, getQuery(req));
  return sendResponse(res, { message: 'Mandals fetched successfully', data: result });
});

export const createItda = asyncHandler(async (req, res) => {
  const payload = { ...req.body, createdBy: req.user?.id, updatedBy: req.user?.id };
  if (payload.verificationStatus === 'verified') {
    payload.verifiedBy = req.user?.id;
    payload.lastVerifiedAt ||= new Date();
  }
  const itda = await locationService.createItda(payload);
  return sendResponse(res, { statusCode: 201, message: 'ITDA created successfully', data: itda });
});

export const updateItda = asyncHandler(async (req, res) => {
  const payload = { ...req.body, updatedBy: req.user?.id };
  if (payload.verificationStatus === 'verified') {
    payload.verifiedBy = req.user?.id;
    payload.lastVerifiedAt ||= new Date();
  }
  const itda = await locationService.updateItda(getParams(req).id, payload);
  return sendResponse(res, { message: 'ITDA updated successfully', data: itda });
});

export const deleteItda = asyncHandler(async (req, res) => {
  await locationService.deleteItda(getParams(req).id);
  return sendResponse(res, { message: 'ITDA deleted successfully', data: null });
});

// Mandals
export const listMandals = asyncHandler(async (req, res) => {
  const result = await locationService.listMandals(getQuery(req));
  return sendResponse(res, { message: 'Mandals fetched successfully', data: result });
});

export const getMandalById = asyncHandler(async (req, res) => {
  const mandal = await locationService.getMandalById(getParams(req).id);
  return sendResponse(res, { message: 'Mandal fetched successfully', data: mandal });
});

export const listVillagesByMandal = asyncHandler(async (req, res) => {
  const result = await locationService.listVillagesByMandal(getParams(req).id, getQuery(req));
  return sendResponse(res, { message: 'Villages fetched successfully', data: result });
});

export const createMandal = asyncHandler(async (req, res) => {
  const mandal = await locationService.createMandal(req.body);
  return sendResponse(res, {
    statusCode: 201,
    message: 'Mandal created successfully',
    data: mandal,
  });
});

export const updateMandal = asyncHandler(async (req, res) => {
  const mandal = await locationService.updateMandal(getParams(req).id, req.body);
  return sendResponse(res, { message: 'Mandal updated successfully', data: mandal });
});

export const deleteMandal = asyncHandler(async (req, res) => {
  await locationService.deleteMandal(getParams(req).id);
  return sendResponse(res, { message: 'Mandal deleted successfully', data: null });
});

// Villages
export const listVillages = asyncHandler(async (req, res) => {
  const result = await locationService.listVillages(getQuery(req));
  return sendResponse(res, { message: 'Villages fetched successfully', data: result });
});

export const getVillageById = asyncHandler(async (req, res) => {
  const village = await locationService.getVillageById(getParams(req).id);
  return sendResponse(res, { message: 'Village fetched successfully', data: village });
});

export const createVillage = asyncHandler(async (req, res) => {
  const village = await locationService.createVillage(req.body);
  return sendResponse(res, {
    statusCode: 201,
    message: 'Village created successfully',
    data: village,
  });
});

export const updateVillage = asyncHandler(async (req, res) => {
  const village = await locationService.updateVillage(getParams(req).id, req.body);
  return sendResponse(res, { message: 'Village updated successfully', data: village });
});

export const deleteVillage = asyncHandler(async (req, res) => {
  await locationService.deleteVillage(getParams(req).id);
  return sendResponse(res, { message: 'Village deleted successfully', data: null });
});
