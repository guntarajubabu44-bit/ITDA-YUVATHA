import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import AppProviders from './app/providers'
import '@yuvatha/ui/tokens.css'
import { USE_MOCK_API } from './services/runtimeConfig'
import './styles/global.css'

// Web fonts are requested with media="print" so they do not block the first paint (index.html).
for (const link of document.querySelectorAll('link[data-deferred-fonts]')) link.media = 'all'

async function bootstrap() {
  if (USE_MOCK_API) {
    const { worker } = await import('./mocks/browser')
    await worker.start({ onUnhandledRequest: 'bypass' })
  }

  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <AppProviders>
        <App />
      </AppProviders>
    </React.StrictMode>,
  )
}

bootstrap()
