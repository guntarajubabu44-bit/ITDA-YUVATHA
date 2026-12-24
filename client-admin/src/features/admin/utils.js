export function downloadCsv(filename, rows) {
  const csv = rows
    .map((row) =>
      row
        .map((value) => {
          const text = value === null || value === undefined ? '' : String(value)
          return `"${text.replace(/"/g, '""')}"`
        })
        .join(','),
    )
    .join('\r\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function adminItdaScope(user) {
  return user?.role === 'itda_admin' ? user.itdaId || user.itda?.id || user.itdaSlug || '' : ''
}

export function adminItdaLabel(user, language) {
  const value = user?.itdaName || user?.itda?.name
  if (typeof value === 'string') return value
  if (value && typeof value === 'object') return value[language] || value.en || adminItdaScope(user)
  return adminItdaScope(user)
}
