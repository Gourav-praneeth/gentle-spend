import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import './styles.css'
import { AppDataProvider } from './context/AppDataContext'
import { startInstallPromptCapture } from './lib/install'

registerSW({ immediate: true })
startInstallPromptCapture()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppDataProvider><App /></AppDataProvider>
  </StrictMode>,
)
