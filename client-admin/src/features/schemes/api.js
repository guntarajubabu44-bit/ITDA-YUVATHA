import api from '../../services/axios'

export async function fetchSchemeHistory(scope, id) {
  const prefix = scope === 'itda' ? '/itda/managed-schemes' : scope === 'state' ? '/state/schemes' : '/super/schemes'
  const path = scope === 'state' ? `${prefix}/${encodeURIComponent(id)}/history` : `${prefix}/${encodeURIComponent(id)}/history`
  const { data } = await api.get(path)
  return data.items
}
