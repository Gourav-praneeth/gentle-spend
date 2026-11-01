import type { TransactionType } from './types'

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export interface InstallState {
  installed: boolean
  ios: boolean
  promptAvailable: boolean
}

let deferredPrompt: BeforeInstallPromptEvent | null = null
let captureStarted = false
const listeners = new Set<() => void>()

function notify() { listeners.forEach((listener) => listener()) }

export function isIosDevice() {
  const agent = navigator.userAgent
  return /iPad|iPhone|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)
}

export function isInstalledApp() {
  const navigatorWithStandalone = navigator as Navigator & { standalone?: boolean }
  return navigatorWithStandalone.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true
}

export function getInstallState(): InstallState {
  return { installed: isInstalledApp(), ios: isIosDevice(), promptAvailable: Boolean(deferredPrompt) }
}

export function subscribeToInstallState(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function startInstallPromptCapture() {
  if (captureStarted) return
  captureStarted = true
  window.addEventListener('beforeinstallprompt', ((event: BeforeInstallPromptEvent) => {
    event.preventDefault()
    deferredPrompt = event
    notify()
  }) as EventListener)
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    notify()
  })
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', notify)
}

export async function requestInstall() {
  if (!deferredPrompt) return 'unavailable' as const
  const prompt = deferredPrompt
  await prompt.prompt()
  const { outcome } = await prompt.userChoice
  if (outcome === 'accepted') {
    deferredPrompt = null
    notify()
  }
  return outcome
}

export function quickActionFromUrl(url: string): TransactionType | undefined {
  const action = new URL(url).searchParams.get('action')
  if (action === 'add-expense') return 'expense'
  if (action === 'add-income') return 'income'
  return undefined
}

export function clearQuickActionFromUrl(url: string) {
  const next = new URL(url)
  next.searchParams.delete('action')
  return `${next.pathname}${next.search}${next.hash}`
}
