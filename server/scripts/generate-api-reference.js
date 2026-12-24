// Generates docs/api/README.md from the code itself:
//   - every route, from the live Express router in src/app.js (method, path, named middleware)
//   - request bodies validated with the shared Zod schemas (packages/shared), as JSON Schema
//   - every Mongoose model's fields (type, required, enum, default, reference)
//
//   npm run docs:api           write the file
//   npm run docs:api -- --check  fail if the committed file is out of date (CI)
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

process.env.NODE_ENV ||= 'test'
const output = fileURLToPath(new URL('../../docs/api/README.md', import.meta.url))

const { default: app } = await import('../src/app.js')
const shared = await import('@yuvatha/shared')
const mongoose = (await import('mongoose')).default

// Who each mount point admits. Mirrors the authenticate/authorizeRoles middleware in src/app.js;
// the generator fails if a mount point appears that is not listed here.
const mountAccess = {
  '/api/super': 'Super Admin',
  '/api/state': 'State Admin, Super Admin',
  '/api/itda': 'ITDA Admin',
  '/api/reports': 'Super Admin, State Admin, ITDA Admin',
  '/api/admin': 'Administrator (scoped)',
  '/api/youth': 'Per route',
  '/api/auth': 'Public (student sign-in)',
  '/api/admin-auth': 'Public (administrator sign-in)',
  '/api': 'Per route',
}
const guardNames = new Set([
  'authenticateRequest',
  'authenticateStudent',
  'authenticateAdmin',
  'adminIpAllowlist',
  'scopeGuard',
  'requireCsrf',
  'requireWorkflowExtensions',
])

const routes = []
const within = (path, scope) => scope === '' || path === scope || path.startsWith(`${scope}/`)
// A middleware layer guards the routes registered after it under its own path, so each guard is
// kept with the path it was mounted on.
function collect(stack, prefix, inheritedGuards) {
  const guards = [...inheritedGuards]
  for (const layer of stack) {
    const path = layer.rawPath === '/' || layer.rawPath === undefined ? '' : String(layer.rawPath)
    const scope = `${prefix}${path}`
    const applicable = (target) => guards.filter((guard) => within(target, guard.scope))
    if (layer.route) {
      const handlers = layer.route.stack
        .map((item) => item.name)
        .filter((name) => guardNames.has(name))
      // A route can be registered on several paths at once (router.get([a, b], ...)).
      for (const routePath of [].concat(layer.route.path)) {
        const target = `${prefix}${routePath}`
        for (const method of Object.keys(layer.route.methods)) {
          routes.push({
            method: method.toUpperCase(),
            path: target,
            guards: [...new Set([...applicable(target).map(({ name }) => name), ...handlers])],
          })
        }
      }
    } else if (layer.handle?.stack) {
      collect(layer.handle.stack, scope, applicable(scope))
    } else if (guardNames.has(layer.name)) {
      guards.push({ name: layer.name, scope })
    }
  }
}
collect(app.router.stack, '', [])

function accessFor(path, guards) {
  const mount = Object.keys(mountAccess)
    .sort((a, b) => b.length - a.length)
    .find((prefix) => path === prefix || path.startsWith(`${prefix}/`))
  if (!mount) throw new Error(`No access entry for ${path}: add its mount point to mountAccess.`)
  if (mountAccess[mount] !== 'Per route') return mountAccess[mount]
  return guards.includes('authenticateRequest') ? 'Signed in (role checked by the route)' : 'Public'
}

function fieldRows(schema, prefix = '') {
  const rows = []
  schema.eachPath((name, type) => {
    if (['__v', '_id'].includes(name)) return
    const options = type.options || {}
    const kind =
      type.instance === 'Array' && type.caster ? `${type.caster.instance}[]` : type.instance
    const details = [
      options.required ? 'required' : '',
      options.unique ? 'unique' : '',
      options.enum ? `one of: ${[].concat(options.enum.values || options.enum).join(', ')}` : '',
      options.ref ? `→ ${options.ref}` : '',
      options.default !== undefined && typeof options.default !== 'function'
        ? `default: ${JSON.stringify(options.default)}`
        : '',
      options.select === false ? 'not returned by default' : '',
    ].filter(Boolean)
    rows.push(`| \`${prefix}${name}\` | ${kind} | ${details.join('; ').replace(/\|/g, '\\|')} |`)
    if (type.schema) rows.push(...fieldRows(type.schema, `${prefix}${name}.`))
  })
  return rows
}

// Importing every model registers it with Mongoose.
const modelFiles = [
  'Application',
  'AuditLog',
  'Counter',
  'District',
  'Document',
  'EligibilityCertificate',
  'GramPanchayat',
  'Grievance',
  'Itda',
  'Mandal',
  'Notification',
  'OpportunityApplication',
  'OtpChallenge',
  'Panchayat',
  'Scheme',
  'State',
  'StudentProfile',
  'SuperAdminSetup',
  'SupportRequest',
  'Training',
  'User',
  'Village',
  'YouthDocument',
]
for (const file of modelFiles) await import(`../src/models/${file}.js`)

const zodSchemas = Object.entries(shared).filter(
  ([name, value]) => name.endsWith('Schema') && value instanceof z.ZodType,
)

const lines = [
  '# API reference',
  '',
  '<!-- Generated by server/scripts/generate-api-reference.js. Do not edit by hand: run `npm run docs:api`. -->',
  '',
  'All paths are served by the API (`server/`). Responses are JSON unless the path ends in a file',
  'extension. Authenticated requests send `Authorization: Bearer <accessToken>`; state-changing',
  'requests from a browser also send `X-CSRF-Token` (from `GET /api/security/csrf-token` or',
  '`GET /api/admin-auth/csrf-token`) and come from an origin in `CLIENT_STUDENT_URL` or',
  '`CLIENT_ADMIN_URL`. Errors are `{ "message": "..." }` with a 4xx or 5xx status.',
  '',
  'Routes under the workflow extension answer 404 until `WORKFLOW_EXTENSIONS_ENABLED=true`',
  '(see [feature flags](../feature-flags.md)).',
  '',
  `## Routes (${routes.length})`,
  '',
  '| Method | Path | Access | Guards |',
  '| --- | --- | --- | --- |',
  ...routes.map(
    ({ method, path, guards }) =>
      `| ${method} | \`${path}\` | ${accessFor(path, guards)} | ${guards.map((g) => `\`${g}\``).join(' ')} |`,
  ),
  '',
  '## Request schemas',
  '',
  'Bodies validated with the shared Zod schemas in `packages/shared/src/schemas`, which the',
  'clients also use, shown as JSON Schema.',
  '',
  ...zodSchemas.flatMap(([name, schema]) => [
    `### ${name}`,
    '',
    '```json',
    JSON.stringify(z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }), null, 2),
    '```',
    '',
  ]),
  '## Data models',
  '',
  'Stored documents (MongoDB, `server/src/models`). Responses expose a subset of these fields;',
  '`_id` is returned as `id`.',
  '',
  ...mongoose
    .modelNames()
    .sort()
    .flatMap((name) => [
      `### ${name}`,
      '',
      '| Field | Type | Rules |',
      '| --- | --- | --- |',
      ...fieldRows(mongoose.model(name).schema),
      '',
    ]),
]
const markdown = `${lines.join('\n').trimEnd()}\n`

if (process.argv.includes('--check')) {
  let current = ''
  try {
    current = readFileSync(output, 'utf8').replace(/\r\n/g, '\n')
  } catch {
    // A missing file is out of date.
  }
  if (current !== markdown) {
    console.error(
      'docs/api/README.md is out of date. Run `npm run docs:api` and commit the result.',
    )
    process.exit(1)
  }
  console.log('docs/api/README.md is up to date.')
} else {
  writeFileSync(output, markdown)
  console.log(
    `Wrote ${routes.length} routes and ${mongoose.modelNames().length} models to docs/api/README.md.`,
  )
}
process.exit(0)
