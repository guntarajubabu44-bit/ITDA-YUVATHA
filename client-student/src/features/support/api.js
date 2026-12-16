import api from '../../services/axios'

export async function submitSupportMessage(message) {
  const { data } = await api.post('/support', message)
  return data
}
