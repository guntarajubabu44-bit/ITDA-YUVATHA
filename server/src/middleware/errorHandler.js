// Plain-language reasons for upload (multer) and body-size errors, which
// otherwise reach people as terse library text such as "File too large".
const uploadMessages = {
  LIMIT_FILE_SIZE: 'This file is too large. Choose a smaller file and try again.',
  LIMIT_FILE_COUNT: 'Too many files were selected. Remove some files and try again.',
  LIMIT_UNEXPECTED_FILE: 'This upload was not expected here. Refresh the page and try again.',
  LIMIT_PART_COUNT: 'The form has too many parts. Remove some files and try again.',
  LIMIT_FIELD_COUNT: 'The form has too many fields. Refresh the page and try again.',
  LIMIT_FIELD_VALUE: 'Some of the form details are too long. Shorten them and try again.',
}

export function errorHandler(logger) {
  return (error, _request, response, _next) => {
    const tooLarge = error.code === 'LIMIT_FILE_SIZE' || error.type === 'entity.too.large'
    const status = tooLarge
      ? 413
      : error.code === 11000
        ? 409
        : error.name === 'ValidationError' || error.name === 'CastError'
          ? 400
          : error.name === 'MulterError'
            ? 400
            : Number(error.status || error.statusCode) || 500
    const message =
      status >= 500
        ? 'The service encountered an error. Please try again.'
        : (tooLarge && uploadMessages.LIMIT_FILE_SIZE) ||
          (error.name === 'MulterError' && uploadMessages[error.code]) ||
          error.message

    if (status >= 500)
      logger.error('Unhandled API error', { message: error.message, stack: error.stack })

    return response.status(status).json({
      success: false,
      message,
      data: null,
    })
  }
}
