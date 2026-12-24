import path from 'node:path';
import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

const MAX_PDF_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_PDF_FILES = 5;

const storage = multer.memoryStorage();

function pdfFileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const isPdfMime = file.mimetype === 'application/pdf';
  const isPdfExt = ext === '.pdf';

  if (!isPdfMime || !isPdfExt) {
    return cb(new ApiError(400, 'Only PDF files (.pdf, application/pdf) are allowed'));
  }

  return cb(null, true);
}

const multerInstance = multer({
  storage,
  fileFilter: pdfFileFilter,
  limits: {
    fileSize: MAX_PDF_SIZE_BYTES,
    files: MAX_PDF_FILES,
  },
});

const PDF_MAGIC_HEADER = '%PDF-';

function hasValidPdfMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < PDF_MAGIC_HEADER.length) {
    return false;
  }
  return buffer.subarray(0, PDF_MAGIC_HEADER.length).toString('ascii') === PDF_MAGIC_HEADER;
}

/**
 * Middleware accepting up to 5 PDF files under field name "attachments"
 * with MIME, extension, size, and %PDF- magic-byte validation.
 */
export function uploadOpportunityPdfs(fieldName = 'attachments', maxCount = MAX_PDF_FILES) {
  const handler = multerInstance.array(fieldName, maxCount);

  return (req, res, next) => {
    handler(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return next(new ApiError(400, 'PDF file size must not exceed 5 MB'));
          }
          if (err.code === 'LIMIT_FILE_COUNT') {
            return next(new ApiError(400, `Maximum ${maxCount} PDF files allowed per upload`));
          }
          return next(new ApiError(400, `Upload error: ${err.message}`));
        }

        return next(err);
      }

      for (const file of req.files || []) {
        if (!hasValidPdfMagicBytes(file.buffer)) {
          return next(new ApiError(400, `File "${file.originalname}" is not a valid PDF document`));
        }
      }

      return next();
    });
  };
}
