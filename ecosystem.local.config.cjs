// Local "always on" setup: API + student/admin portals (via dev gateway) under PM2.
// Start:   pm2 start ecosystem.local.config.cjs && pm2 save
// Status:  pm2 status      Logs: pm2 logs      Stop: pm2 stop all
const path = require('path')
const vite = path.join(__dirname, 'node_modules', 'vite', 'bin', 'vite.js')

module.exports = {
  apps: [
    {
      name: 'yuvatha-api',
      cwd: path.join(__dirname, 'server'),
      script: 'src/server.js',
      // Restart the API automatically when backend source changes.
      watch: ['src'],
      ignore_watch: ['node_modules', 'private-uploads', 'data'],
      watch_delay: 1000,
      autorestart: true,
      max_memory_restart: '512M',
      env: { NODE_ENV: 'development', PORT: 5000, TRUST_PROXY_HOPS: 0 },
    },
    // Same layout as `npm run dev`: student + admin Vite servers behind one
    // gateway on http://localhost:5173. Vite is run directly with node (npm
    // .cmd shims don't run under PM2 on Windows); Vite does its own hot reload.
    {
      name: 'yuvatha-student',
      cwd: path.join(__dirname, 'client-student'),
      script: vite,
      args: '--host 0.0.0.0 --port 5174 --strictPort',
      autorestart: true,
    },
    {
      name: 'yuvatha-admin',
      cwd: path.join(__dirname, 'client-admin'),
      script: vite,
      args: '--host 0.0.0.0 --port 5175 --strictPort --base /__admin/',
      autorestart: true,
    },
    {
      name: 'yuvatha-gateway',
      cwd: __dirname,
      script: 'scripts/dev-gateway.mjs',
      autorestart: true,
    },
  ],
}
