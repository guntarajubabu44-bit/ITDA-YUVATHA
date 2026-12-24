// k6 load test for the four busiest paths: student login, the scheme list, application submit,
// and the administrator reports. See load/README.md.
//
//   k6 run -e PROFILE=smoke load/k6/yuvatha.js     # CI: a few users, checks the flows work
//   k6 run -e PROFILE=load  load/k6/yuvatha.js     # expected peak (application season)
//   k6 run -e PROFILE=stress load/k6/yuvatha.js    # 3x peak, to find the breaking point
import http from 'k6/http'
import { check, sleep } from 'k6'
import exec from 'k6/execution'
// k6's own multipart encoder cannot repeat a field name; the server takes documents[] per file.
import { FormData } from 'https://jslib.k6.io/formdata/0.0.2/index.js'
import {
  adminLogin,
  bearer,
  env,
  loadStudentEmail,
  requireSecrets,
  samplePdf,
  studentLogin,
} from './lib.js'

const profiles = {
  smoke: { browse: 2, logins: 2, submits: 2, reports: 1, duration: '30s' },
  load: { browse: 150, logins: 20, submits: 20, reports: 10, duration: '5m' },
  stress: { browse: 450, logins: 60, submits: 60, reports: 30, duration: '5m' },
}
const profile = profiles[__ENV.PROFILE || 'smoke']
if (!profile) throw new Error(`PROFILE must be one of ${Object.keys(profiles).join(', ')}.`)

const rampingUsers = (target, exec) => ({
  executor: 'ramping-vus',
  exec,
  startVUs: 0,
  stages: [
    { duration: '30s', target },
    { duration: profile.duration, target },
    { duration: '15s', target: 0 },
  ],
  gracefulRampDown: '10s',
})

export const options = {
  scenarios: {
    scheme_list: rampingUsers(profile.browse, 'schemeList'),
    login: rampingUsers(profile.logins, 'login'),
    // Each load-test student can apply once per seed, so submissions are shared iterations over
    // the seeded pool (LOAD_STUDENTS), spread over the run.
    application_submit: {
      executor: 'shared-iterations',
      exec: 'applicationSubmit',
      vus: profile.submits,
      iterations: env.loadStudents,
      maxDuration: '10m',
    },
    reports: rampingUsers(profile.reports, 'reports'),
  },
  thresholds: {
    // Targets from docs/runbook.md#performance-targets.
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
    'http_req_duration{name:GET /api/schemes}': ['p(95)<400'],
    'http_req_duration{name:POST /api/auth/login}': ['p(95)<800'],
    'http_req_duration{name:POST /api/auth/otp/verify}': ['p(95)<800'],
    'http_req_duration{name:POST /api/student/schemes/:id/applications}': ['p(95)<1500'],
    'http_req_duration{name:GET /api/reports}': ['p(95)<1500'],
  },
}

export function setup() {
  requireSecrets()
  const schemes = http.get(`${env.apiUrl}/api/schemes`, { tags: { name: 'GET /api/schemes' } })
  const items = schemes.json('items') || schemes.json('schemes') || []
  // The demo seed's open scheme that the load-test students are eligible for.
  const scheme = items.find((item) => item.title === 'Youth Skills Scholarship') || items[0]
  if (!scheme) throw new Error('No open scheme found. Run the demo seed first.')
  return {
    schemeId: scheme.id || scheme._id,
    requiredDocuments: scheme.requiredDocuments || [],
    adminToken: adminLogin(),
  }
}

export function schemeList() {
  const queries = ['', '?q=scholarship', '?category=ST', '?q=education']
  const response = http.get(
    `${env.apiUrl}/api/schemes${queries[exec.vu.iterationInScenario % 4]}`,
    {
      tags: { name: 'GET /api/schemes' },
    },
  )
  check(response, { 'schemes: 200': (r) => r.status === 200 })
  sleep(1 + Math.random() * 2)
}

export function login() {
  const number = 1 + (exec.scenario.iterationInTest % env.loadStudents)
  studentLogin(loadStudentEmail(number))
  sleep(2 + Math.random() * 3)
}

export function applicationSubmit(data) {
  const accessToken = studentLogin(loadStudentEmail(exec.scenario.iterationInTest + 1))
  if (!accessToken) return
  const form = new FormData()
  form.append('documentTypes', JSON.stringify(data.requiredDocuments))
  data.requiredDocuments.forEach((_type, index) =>
    form.append('documents', http.file(samplePdf, `document-${index + 1}.pdf`, 'application/pdf')),
  )
  const response = http.post(
    `${env.apiUrl}/api/student/schemes/${data.schemeId}/applications`,
    form.body(),
    {
      headers: {
        ...bearer(accessToken),
        Origin: env.studentOrigin,
        'Content-Type': `multipart/form-data; boundary=${form.boundary}`,
      },
      tags: { name: 'POST /api/student/schemes/:id/applications' },
    },
  )
  check(response, {
    'submit: 201 with an application number': (r) =>
      r.status === 201 && /^YUV-\d{4}-\d{6}$/.test(r.json('application.applicationNo') || ''),
  })
  sleep(1)
}

export function reports(data) {
  const response = http.get(`${env.apiUrl}/api/reports`, {
    headers: bearer(data.adminToken),
    tags: { name: 'GET /api/reports' },
  })
  check(response, { 'reports: 200': (r) => r.status === 200 })
  sleep(3 + Math.random() * 4)
}
