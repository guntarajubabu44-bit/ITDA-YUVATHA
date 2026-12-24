export function successResponse(data, message = 'Request completed successfully.') {
  return { success: true, message, data }
}

export function sendSuccess(response, data, message) {
  return response.json(successResponse(data, message))
}
