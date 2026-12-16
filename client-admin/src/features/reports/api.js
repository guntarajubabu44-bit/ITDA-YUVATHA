import api from '../../services/axios'

export async function fetchApplicationReports(params) {
  const { data } = await api.get('/reports', { params })
  return data
}

export async function downloadApplicationReport(format, params) {
  const { data } = await api.get(`/reports/export.${format}`, {
    params,
    responseType: 'blob',
  })
  return data
}
