import * as supportService from '../services/support.service.js';
import { sendResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const getQuery = (req) => req.validated?.query || req.query;
const getParams = (req) => req.validated?.params || req.params;

export const createTicket = asyncHandler(async (req, res) => {
  const ticket = await supportService.createSupportTicket(req.body, req.user);
  return sendResponse(res, {
    statusCode: 201,
    message: 'Support ticket created successfully',
    data: ticket,
  });
});

export const createCallbackRequest = asyncHandler(async (req, res) => {
  const ticket = await supportService.createSupportTicket({
    category: 'other',
    priority: 'medium',
    subject: 'Youth requested a counsellor call-back',
    description: req.body.message || 'Please call me back about opportunities and services.',
    preferredTimeWindow: req.body.preferredTimeWindow,
  }, req.user);
  return sendResponse(res, { statusCode: 201, message: 'Call-back request received', data: ticket });
});

export const createPublicContact = asyncHandler(async (req, res) => {
  const result = await supportService.createPublicContact(req.body);
  return sendResponse(res, { statusCode: 201, message: 'Support message received', data: result });
});

export const listMyTickets = asyncHandler(async (req, res) => {
  const result = await supportService.listMyTickets(req.user.id, getQuery(req));
  return sendResponse(res, { message: 'Support tickets fetched successfully', data: result });
});

export const getMyTicketById = asyncHandler(async (req, res) => {
  const ticket = await supportService.getMyTicketById(getParams(req).id, req.user.id);
  return sendResponse(res, { message: 'Support ticket fetched successfully', data: ticket });
});

export const replyMyTicket = asyncHandler(async (req, res) => {
  const ticket = await supportService.addYouthTicketResponse(
    getParams(req).id,
    req.body.message,
    req.user
  );
  return sendResponse(res, {
    message: 'Support ticket response added successfully',
    data: ticket,
  });
});

export const listAdminTickets = asyncHandler(async (req, res) => {
  const result = await supportService.listAdminTickets(getQuery(req), req.itdaScope);
  return sendResponse(res, { message: 'Support tickets fetched successfully', data: result });
});

export const getAdminTicketById = asyncHandler(async (req, res) => {
  const ticket = await supportService.getAdminTicketById(getParams(req).id, req.itdaScope);
  return sendResponse(res, { message: 'Support ticket fetched successfully', data: ticket });
});

export const respondToTicket = asyncHandler(async (req, res) => {
  const ticket = await supportService.addAdminTicketResponse(
    getParams(req).id,
    req.body,
    req.user,
    req.itdaScope
  );
  return sendResponse(res, {
    message: 'Support ticket response added successfully',
    data: ticket,
  });
});

export const updateTicketStatus = asyncHandler(async (req, res) => {
  const ticket = await supportService.updateAdminTicketStatus(
    getParams(req).id,
    req.body.status,
    req.user,
    req.itdaScope
  );
  return sendResponse(res, {
    message: 'Support ticket status updated successfully',
    data: ticket,
  });
});
