/* global process, console */
// Local development gateway: serves the student portal and every admin
// dashboard from one origin (http://localhost:5173).
//
//   /admin, /super-admin, /state-admin, /itda-admin  -> admin Vite server
//   /__admin/* (admin assets and HMR)                 -> admin Vite server
//   /api/*                                            -> API
//   everything else                                   -> student Vite server
//
// The admin Vite server runs with base "/__admin/" so its module and asset
// URLs never collide with the student app's.
import http from 'node:http'
import net from 'node:net'

const PORT = Number(process.env.GATEWAY_PORT || 5173)
const ADMIN = { host: '127.0.0.1', port: Number(process.env.ADMIN_DEV_PORT || 5175) }
const STUDENT = { host: '127.0.0.1', port: Number(process.env.STUDENT_DEV_PORT || 5174) }
const API = { host: '127.0.0.1', port: Number(process.env.API_PORT || 5000) }
const ADMIN_BASE = '/__admin'
const adminPage = /^\/(admin|super-admin|state-admin|itda-admin)(\/|\?|$)/

function route(url = '/') {
  if (url.startsWith('/api/') || url === '/api') return { target: API, path: url }
  if (url.startsWith(`${ADMIN_BASE}/`) || url === ADMIN_BASE) return { target: ADMIN, path: url }
  if (adminPage.test(url)) return { target: ADMIN, path: `${ADMIN_BASE}${url}` }
  return { target: STUDENT, path: url }
}

const server = http.createServer((request, response) => {
  const { target, path } = route(request.url)
  const upstream = http.request(
    {
      ...target,
      method: request.method,
      path,
      headers: { ...request.headers, host: `localhost:${target.port}` },
    },
    (upstreamResponse) => {
      response.writeHead(upstreamResponse.statusCode || 502, upstreamResponse.headers)
      upstreamResponse.pipe(response)
    },
  )
  upstream.on('error', (error) => {
    if (!response.headersSent) response.writeHead(502, { 'content-type': 'text/plain' })
    response.end(`Dev gateway: ${target.port} is not reachable yet (${error.code}). Retry shortly.`)
  })
  request.pipe(upstream)
})

// WebSocket upgrades (Vite HMR) are piped as raw TCP to the chosen server.
server.on('upgrade', (request, socket, head) => {
  const { target, path } = route(request.url)
  const upstream = net.connect(target.port, target.host, () => {
    const headers = Object.entries({ ...request.headers, host: `localhost:${target.port}` })
      .map(([name, value]) => `${name}: ${value}`)
      .join('\r\n')
    upstream.write(`${request.method} ${path} HTTP/${request.httpVersion}\r\n${headers}\r\n\r\n`)
    if (head?.length) upstream.write(head)
    upstream.pipe(socket)
    socket.pipe(upstream)
  })
  upstream.on('error', () => socket.destroy())
  socket.on('error', () => upstream.destroy())
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`One portal for everything: http://localhost:${PORT}`)
  console.log(`  Student portal      http://localhost:${PORT}/`)
  console.log(`  Admin / ITDA login  http://localhost:${PORT}/admin/login`)
  console.log(`  Super Admin login   http://localhost:${PORT}/super-admin/login`)
})
