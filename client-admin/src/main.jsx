import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import AppProviders from './app/providers'
import { applyTheme, useThemeStore } from './features/workspace/theme'
import '@yuvatha/ui/tokens.css'
import './styles/global.css'

// Apply the saved light or dark theme before the first paint so the page never flashes.
applyTheme(useThemeStore.getState().theme)

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppProviders>
      <App />
    </AppProviders>
  </React.StrictMode>,
)
