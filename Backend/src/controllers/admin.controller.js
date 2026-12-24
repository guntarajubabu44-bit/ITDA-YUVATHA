import * as adminService from '../services/admin.service.js';
import { sendResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const getQuery = (req) => req.validated?.query || req.query;
const getParams = (req) => req.validated?.params || req.params;

export const createAdminStaff = asyncHandler(async (req, res) => {
  const staff = await adminService.createAdminStaff(req.body, req.user);
  res.locals.auditResourceId = String(staff._id);
  return sendResponse(res, {
    statusCode: 201,
    message: 'Admin staff account created successfully',
    data: staff,
  });
});

export const listAdminStaff = asyncHandler(async (req, res) => {
  const result = await adminService.listAdminStaff(getQuery(req));
  return sendResponse(res, { message: 'Admin staff fetched successfully', data: result });
});

export const getAdminStaffById = asyncHandler(async (req, res) => {
  const staff = await adminService.getAdminStaffById(getParams(req).id);
  return sendResponse(res, { message: 'Admin staff fetched successfully', data: staff });
});

export const updateAdminStaff = asyncHandler(async (req, res) => {
  const staff = await adminService.updateAdminStaff(getParams(req).id, req.body, req.user);
  return sendResponse(res, { message: 'Admin staff updated successfully', data: staff });
});

export const setAdminStaffStatus = asyncHandler(async (req, res) => {
  const staff = await adminService.setAdminStaffStatus(
    getParams(req).id,
    req.body.isActive,
    req.user
  );
  return sendResponse(res, { message: 'Admin staff status updated successfully', data: staff });
});

export const listYouth = asyncHandler(async (req, res) => {
  const result = await adminService.listYouth(getQuery(req), req.itdaScope);
  return sendResponse(res, { message: 'Registered youth fetched successfully', data: result });
});

export const getRegisteredCountPerItda = asyncHandler(async (_req, res) => {
  const data = await adminService.getRegisteredCountPerItda(_req.itdaScope);
  return sendResponse(res, {
    message: 'Registered youth counts per ITDA fetched successfully',
    data,
  });
});

export const exportYouthReport = asyncHandler(async (req, res) => {
  const { filename, contentType, buffer } = await adminService.exportYouthReport(
    getQuery(req),
    req.itdaScope
  );
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(buffer);
});

export const getYouthById = asyncHandler(async (req, res) => {
  const youth = await adminService.getYouthById(getParams(req).id, req.itdaScope);
  return sendResponse(res, { message: 'Youth profile fetched successfully', data: youth });
});

export const listAuditLogs = asyncHandler(async (req, res) => {
  const result = await adminService.listAuditLogs(getQuery(req), req.itdaScope);
  return sendResponse(res, { message: 'Audit logs fetched successfully', data: result });
});
