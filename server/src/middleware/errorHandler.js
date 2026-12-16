export function errorHandler(logger) {
  return (error, _request, response, _next) => {
    const status =
      error.code === 'LIMIT_FILE_SIZE'
        ? 413
        : error.code === 11000
          ? 409
          : error.name === 'ValidationError' || error.name === 'CastError'
            ? 400
            : error.name === 'MulterError'
              ? 400
              : Number(error.status || error.statusCode) || 500
    const message =
      status >= 500 ? 'The service encountered an error. Please try again.' : error.message

    if (status >= 500)
      logger.error('Unhandled API error', { message: error.message, stack: error.stack })

    return response.status(status).json({
      success: false,
      message,
      data: null,
    })
  }
}
