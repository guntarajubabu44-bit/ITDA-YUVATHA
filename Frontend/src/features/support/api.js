import api from '../../services/axios'
import { unwrapResponse } from '../../services/backendApi'

export async function submitSupportMessage(message) {
  return unwrapResponse(await api.post('/support/contact', {
    name: message.name,
    email: message.email,
    message: message.message,
  }))
}
