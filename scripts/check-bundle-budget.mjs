// Fails when a built app grows past its budget (bundle-budget.json), so size regressions are
// caught in CI. Run after `npm run build`: node scripts/check-bundle-budget.mjs
//
// For each app it measures, gzip level 9:
//   initialJsKiB  the entry script plus every <link rel="modulepreload"> in dist/index.html,
//                 i.e. the JavaScript every visitor downloads before the first route renders
//   initialCssKiB the stylesheets linked from dist/index.html
//   largestChunkKiB the largest lazily loaded JavaScript chunk
//   publicImageKiB  the largest image copied from public/ (raw bytes)
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const root = fileURLToPath(new URL('..', import.meta.url))
const budgets = JSON.parse(readFileSync(join(root, 'bundle-budget.json'), 'utf8'))
const kib = (bytes) => Math.round((bytes / 1024) * 10) / 10
const gzipKiB = (file) => kib(gzipSync(readFileSync(file), { level: 9 }).length)

function walk(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

let failed = false
for (const [app, budget] of Object.entries(budgets.apps)) {
  const dist = join(root, app, 'dist')
  let html
  try {
    html = readFileSync(join(dist, 'index.html'), 'utf8')
  } catch {
    console.error(`${app}: dist/index.html is missing. Run the build first.`)
    failed = true
    continue
  }
  const attribute = (pattern) => [...html.matchAll(pattern)].map((match) => match[1])
  const initialScripts = new Set([
    ...attribute(/<script[^>]+type="module"[^>]+src="([^"]+)"/g),
    ...attribute(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g),
  ])
  const initialStyles = attribute(/<link[^>]+rel="stylesheet"[^>]+href="(\/assets\/[^"]+)"/g)
  const fromDist = (url) => join(dist, url.replace(/^\//, ''))

  const measured = {
    initialJsKiB: [...initialScripts].reduce((sum, url) => sum + gzipKiB(fromDist(url)), 0),
    initialCssKiB: initialStyles.reduce((sum, url) => sum + gzipKiB(fromDist(url)), 0),
    largestChunkKiB: 0,
    publicImageKiB: 0,
  }
  let largestChunk = ''
  for (const file of readdirSync(join(dist, 'assets')).filter((name) => name.endsWith('.js'))) {
    const size = gzipKiB(join(dist, 'assets', file))
    if (!initialScripts.has(`/assets/${file}`) && size > measured.largestChunkKiB) {
      measured.largestChunkKiB = size
      largestChunk = file
    }
  }
  let largestImage = ''
  for (const file of walk(join(root, app, 'public'))) {
    if (!['.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.svg'].includes(extname(file)))
      continue
    const size = kib(statSync(file).size)
    if (size > measured.publicImageKiB) {
      measured.publicImageKiB = size
      largestImage = file.slice(root.length)
    }
  }

  console.log(`\n${app}`)
  for (const [metric, limit] of Object.entries(budget)) {
    const value = Math.round(measured[metric] * 10) / 10
    const note =
      metric === 'largestChunkKiB'
        ? ` (${largestChunk})`
        : metric === 'publicImageKiB'
          ? ` (${largestImage})`
          : ''
    const ok = value <= limit
    if (!ok) failed = true
    console.log(
      `  ${ok ? 'ok  ' : 'FAIL'} ${metric.padEnd(16)} ${String(value).padStart(7)} / ${limit} KiB${note}`,
    )
  }
}

if (failed) {
  console.error(
    '\nA bundle budget was exceeded. Split the new code with a lazy import, drop the dependency,' +
      ' or, if the growth is intended, raise the budget in bundle-budget.json in the same pull request.',
  )
  process.exit(1)
}
