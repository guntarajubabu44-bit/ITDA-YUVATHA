const xmlEscape = (value = '') => String(value).replace(/[<>&"']/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[char])

export default async function handler(_req, res) {
  const apiBase = process.env.PUBLIC_API_BASE_URL
  if (!apiBase) return res.status(503).send('Sitemap source is not configured')
  const site = process.env.PUBLIC_SITE_URL || `https://${process.env.VERCEL_URL || 'localhost'}`
  const root = site.replace(/\/$/, '')
  const api = apiBase.replace(/\/$/, '')
  const urls = new Set([`${root}/`, `${root}/opportunities`, `${root}/trainings`, `${root}/itdas`])
  try {
    for (const resource of ['opportunities', 'itdas']) {
      for (let page = 1; page <= 50; page += 1) {
        const response = await fetch(`${api}/${resource}?page=${page}&limit=100`, { signal: AbortSignal.timeout(4000) })
        if (!response.ok) throw new Error(`Unable to read public ${resource}`)
        const body = await response.json()
        const data = body?.data?.data || body?.data || body
        const items = data.items || []
        for (const item of items) {
          const id = item._id || item.id
          if (!id) continue
          urls.add(`${root}/${resource === 'itdas' ? `itdas/${encodeURIComponent(item.slug || id)}` : `o/${encodeURIComponent(id)}`}`)
        }
        if (items.length < 100 || (data.pagination?.totalPages && page >= data.pagination.totalPages)) break
      }
    }
  } catch {
    return res.status(503).send('Sitemap is temporarily unavailable')
  }
  res.setHeader('Content-Type', 'application/xml; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600')
  return res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...urls].map((loc) => `<url><loc>${xmlEscape(loc)}</loc></url>`).join('')}</urlset>`)
}
