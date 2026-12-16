import multer from 'multer'

function csvFileFilter(_request, file, callback) {
  if (
    file.mimetype === 'text/csv' ||
    file.mimetype === 'application/csv' ||
    file.mimetype === 'application/vnd.ms-excel'
  ) {
    if (/\.csv$/i.test(file.originalname)) return callback(null, true)
  }
  const error = new Error('Upload a CSV file.')
  error.status = 400
  return callback(error)
}

export const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 20, fieldSize: 1024, parts: 21 },
  fileFilter: csvFileFilter,
})

export function validateCsvFile(file) {
  if (!file?.buffer?.length || file.buffer.includes(0)) {
    const error = new Error('The uploaded CSV is empty or contains binary data.')
    error.status = 400
    throw error
  }
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(file.buffer)
  } catch {
    const error = new Error('The uploaded CSV must use UTF-8 text encoding.')
    error.status = 400
    throw error
  }
}
