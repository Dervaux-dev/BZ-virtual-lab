import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './i18n'
import './styles/index.css'
import { App } from './app/App'
import { hydrateSession } from './store/session'

hydrateSession()

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .then((registration) => navigator.serviceWorker.ready.then(() => registration))
      .then((registration) => {
        // The service worker cannot know the hashed vendor chunks, so hand it
        // every asset this page loaded. Without this, the first online visit
        // followed by an offline reload would miss the JS/CSS chunks.
        const urls = performance
          .getEntriesByType('resource')
          .map((entry) => entry.name)
          .filter((name) => name.startsWith(window.location.origin) && name.includes('/assets/'))
        const worker = navigator.serviceWorker.controller ?? registration.active
        worker?.postMessage({ type: 'CACHE_ASSETS', urls })
      })
      .catch(() => undefined)
  })
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
