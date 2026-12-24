const htmlEscape = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
const localized = (value, language) => typeof value === 'string' ? value : value?.[language] || value?.en || value?.te || ''
const languageFrom = (req) => {
  const requested = new URL(req.url, `https://${req.headers.host || 'localhost'}`).searchParams.get('lang')
  if (requested === 'en' || requested === 'te') return requested
  return /^en(?:[-,;]|$)/i.test(req.headers['accept-language'] || '') ? 'en' : 'te'
}

function jsonLdFor(opportunity, title, description, canonical) {
  const base = { '@context': 'https://schema.org', name: title, description, url: canonical }
  if (opportunity.type === 'job') return { ...base, '@type': 'JobPosting', datePosted: opportunity.publishedAt, validThrough: opportunity.lastDate, hiringOrganization: { '@type': 'Organization', name: localized(opportunity.itda?.name || opportunity.itdaName, 'en') || 'YUVATHA AP' } }
  if (['exam', 'job_fair'].includes(opportunity.type)) return { ...base, '@type': 'Event', startDate: opportunity.startDate, endDate: opportunity.lastDate, eventAttendanceMode: opportunity.location?.isOnline ? 'https://schema.org/OnlineEventAttendanceMode' : 'https://schema.org/OfflineEventAttendanceMode', location: { '@type': 'Place', name: opportunity.location?.venue || opportunity.itda?.name || 'Andhra Pradesh' } }
  if (['training', 'skill', 'skill_course'].includes(opportunity.type)) return { ...base, '@type': 'Course', provider: { '@type': 'Organization', name: opportunity.itda?.name || 'YUVATHA AP' } }
  return null
}

export default async function handler(req, res) {
  const id = new URL(req.url, `https://${req.headers.host || 'localhost'}`).searchParams.get('id') || ''
  if (!/^[a-f\d]{24}$/i.test(id)) return res.status(400).send('Invalid opportunity id')
  const apiBase = process.env.PUBLIC_API_BASE_URL
  if (!apiBase) return res.status(503).send('Public API metadata is not configured')
  const lang = languageFrom(req)
  const site = process.env.PUBLIC_SITE_URL || `https://${req.headers.host || process.env.VERCEL_URL || 'localhost'}`
  const canonical = `${site.replace(/\/$/, '')}/o/${encodeURIComponent(id)}?lang=${lang}`
  let opportunity
  try {
    const response = await fetch(`${apiBase.replace(/\/$/, '')}/opportunities/${encodeURIComponent(id)}`, { headers: { 'Accept-Language': lang }, signal: AbortSignal.timeout(2500) })
    if (!response.ok) return res.status(response.status === 404 ? 404 : 503).send(response.status === 404 ? 'Opportunity not found' : 'Opportunity metadata is temporarily unavailable')
    const body = await response.json()
    opportunity = body?.data?.data || body?.data || body
  } catch {
    return res.status(503).send('Opportunity metadata is temporarily unavailable')
  }
  const title = localized(opportunity.title, lang) || 'YUVATHA AP opportunity'
  const description = localized(opportunity.summary || opportunity.description, lang).slice(0, 300)
  const schema = jsonLdFor(opportunity, title, description, canonical)
  const jsonLd = schema ? `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>` : ''
  const humanPath = `/opportunities/${encodeURIComponent(id)}`
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300')
  res.setHeader('Vary', 'Accept-Language')
  return res.status(200).send(`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${htmlEscape(title)}</title><meta name="description" content="${htmlEscape(description)}"><link rel="canonical" href="${htmlEscape(canonical)}"><meta property="og:type" content="website"><meta property="og:site_name" content="YUVATHA AP"><meta property="og:title" content="${htmlEscape(title)}"><meta property="og:description" content="${htmlEscape(description)}"><meta property="og:url" content="${htmlEscape(canonical)}"><meta property="og:image" content="${htmlEscape(`${site.replace(/\/$/, '')}/icons/icon-512.png`)}"><meta name="twitter:card" content="summary"><meta name="twitter:title" content="${htmlEscape(title)}"><meta name="twitter:description" content="${htmlEscape(description)}">${jsonLd}<meta http-equiv="refresh" content="1;url=${htmlEscape(humanPath)}"></head><body><p><a href="${htmlEscape(humanPath)}">${htmlEscape(title)}</a></p></body></html>`)
}

export { htmlEscape, jsonLdFor, languageFrom }
