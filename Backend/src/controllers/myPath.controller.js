import * as myPathService from '../services/myPath.service.js';
import PDFDocument from 'pdfkit';
import { sendResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { partnerIntegrations } from '../integrations/partners.js';
import { env } from '../config/env.js';

export const getSaved = asyncHandler(async (req, res) => sendResponse(res, { data: await myPathService.getSaved(req.user.id) }));
export const addSaved = asyncHandler(async (req, res) => sendResponse(res, { statusCode: 201, data: await myPathService.addSaved(req.user.id, req.body.opportunityId) }));
export const removeSaved = asyncHandler(async (req, res) => sendResponse(res, { data: await myPathService.removeSaved(req.user.id, req.params.id) }));
export const updateReminderPreferences = asyncHandler(async (req, res) => sendResponse(res, { data: await myPathService.updateReminderPreferences(req.user.id, req.body) }));
export const getReminderPreferences = asyncHandler(async (req, res) => sendResponse(res, { data: await myPathService.getReminderPreferences(req.user.id) }));
export const getDigiLockerStatus = asyncHandler(async (_req, res) => sendResponse(res, { data: { enabled: env.integrations.digilocker.enabled } }));
export const startDigiLockerImport = asyncHandler(async (req, res) => {
  const result = await partnerIntegrations.digiLocker.startDocumentImport(req.body.consent === true, req.body.documentTypes || []);
  sendResponse(res, { statusCode: result.available ? 200 : result.reason === 'disabled' ? 404 : 503, data: result });
});
export const getCv = asyncHandler(async (req, res) => sendResponse(res, { data: await myPathService.getCv(req.user.id) }));
export const downloadCv = asyncHandler(async (req, res) => {
  const cv = await myPathService.getCv(req.user.id);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="my-path-cv.pdf"');
  res.setHeader('Cache-Control', 'private, no-store');
  const pdf = new PDFDocument({ size: 'A4', margin: 54 });
  pdf.pipe(res);
  pdf.fontSize(24).text(cv.fullName || 'Youth profile');
  pdf.moveDown().fontSize(12);
  if (cv.age) pdf.text(`Age: ${cv.age}`);
  if (cv.itda) pdf.text(`ITDA: ${cv.itda}`);
  if (cv.educationQualification) pdf.text(`Qualification: ${cv.educationQualification}`);
  if (cv.interests.length) pdf.text(`Interests: ${cv.interests.join(', ')}`);
  if (cv.skills.length) pdf.text(`Skills: ${cv.skills.join(', ')}`);
  if (cv.experience) pdf.text(`Experience: ${cv.experience}`);
  pdf.end();
});
export const createCvShare = asyncHandler(async (req, res) => sendResponse(res, { statusCode: 201, data: await myPathService.createCvShare(req.user.id, req.body.expiresInDays) }));
export const listCvShares = asyncHandler(async (req, res) => sendResponse(res, { data: await myPathService.listCvShares(req.user.id) }));
export const revokeCvShare = asyncHandler(async (req, res) => sendResponse(res, { data: await myPathService.revokeCvShare(req.user.id, req.params.publicId) }));
export const getPublicCv = asyncHandler(async (req, res) => sendResponse(res, { data: await myPathService.getPublicCv(req.params.publicId) }));
