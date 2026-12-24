import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath } from 'node:url'

const frontendRoot = fileURLToPath(new URL('.', import.meta.url))
const sharedDataDirectory = fileURLToPath(new URL('../shared/', import.meta.url))

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.svg',
        'icons/icon.svg',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'offline.html',
      ],
      manifest: {
        name: 'YUVATHA AP',
        short_name: 'YUVATHA',
        description: 'Every Tribal Youth. Every Opportunity. One Platform.',
        lang: 'te-IN',
        theme_color: '#146c43',
        background_color: '#f8faf8',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
          { src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      workbox: {
        navigateFallback: null,
        globIgnores: [
          '**/mockServiceWorker.js',
          '**/Admin*.js',
          '**/BarChart*.js',
          '**/HelpPage*.js',
          '**/Notification*.js',
          '**/AuthPage*.js',
          '**/Itda*.js',
          '**/StyleguidePage*.js',
          '**/SectionPage*.js',
          '**/NotFoundPage*.js',
          '**/DashboardPage*.js',
          '**/ProfilePage*.js',
          '**/ApplyPage*.js',
          '**/ApplicationsPage*.js',
          '**/ApplicationDetailPage*.js',
          '**/schemas*.js',
        ],
        runtimeCaching: [
          {
            urlPattern: ({ request, url }) =>
              request.mode === 'navigate' && url.origin === self.location.origin,
            handler: 'NetworkOnly',
            options: { precacheFallback: { fallbackURL: '/offline.html' } },
          },
          {
            urlPattern: ({ request, url }) =>
              request.method === 'GET' &&
              url.origin === self.location.origin &&
              !request.headers.has('authorization') &&
              /^\/api\/(?:opportunities(?:\/[^/]+)?|itdas(?:\/[^/]+)?|stats)$/.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'yuvatha-public-api-v1',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 },
              plugins: [
                {
                  cacheKeyWillBeUsed: async ({ request }) => {
                    const cacheUrl = new URL(request.url)
                    cacheUrl.searchParams.set(
                      '__language',
                      request.headers.get('Accept-Language') || 'te',
                    )
                    return cacheUrl.href
                  },
                },
              ],
            },
          },
        ],
      },
    }),
  ],
  server: {
    host: '0.0.0.0',
    port: 5174,
    strictPort: true,
    fs: {
      allow: [frontendRoot, sharedDataDirectory],
    },
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
})
