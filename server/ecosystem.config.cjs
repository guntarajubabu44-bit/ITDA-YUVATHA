module.exports = {
  apps: [
    {
      name: 'yuvatha-api',
      script: 'src/server.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '512M',
      kill_timeout: 10000,
      listen_timeout: 10000,
      env: {
        NODE_ENV: 'development',
        PORT: 5000,
        TRUST_PROXY_HOPS: 0,
      },
      env_staging: {
        NODE_ENV: 'staging',
        PORT: 5000,
        TRUST_PROXY_HOPS: 1,
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 5000,
        TRUST_PROXY_HOPS: 1,
      },
    },
  ],
}
