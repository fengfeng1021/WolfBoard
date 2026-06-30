import React from 'react'
import ReactDOM from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import './styles/index.css'

// Register the service worker for offline / installable PWA support.
// Wrapped defensively so a failed SW registration never blocks the app.
try {
  registerSW({ immediate: true })
} catch {
  /* service worker unsupported — app still works online */
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
