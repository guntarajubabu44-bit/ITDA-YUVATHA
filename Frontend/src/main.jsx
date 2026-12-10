import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import AppProviders from './app/providers'
import { USE_MOCK_API } from './services/runtimeConfig'
import './styles/global.css'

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
