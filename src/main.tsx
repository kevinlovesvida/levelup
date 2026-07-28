import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { clearLegacyCache, lockViewport } from './lib/lockViewport'
import App from './App.tsx'

lockViewport()
clearLegacyCache()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
