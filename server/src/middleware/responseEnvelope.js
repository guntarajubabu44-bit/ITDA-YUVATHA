export function responseEnvelope(_request, response, next) {
  const sendJson = response.json

  response.json = function sendApiResponse(body) {
    if (body && typeof body === 'object' && typeof body.success === 'boolean' && 'data' in body) {
      return sendJson.call(this, body)
    }

    if (this.statusCode >= 400) {
      return sendJson.call(this, {
        success: false,
        message:
          typeof body?.message === 'string' ? body.message : 'The request could not be completed.',
        data: body?.data ?? null,
      })
    }

    return sendJson.call(this, {
      success: true,
      message: typeof body?.message === 'string' ? body.message : 'Request completed successfully.',
      data: body,
    })
  }

  next()
}
