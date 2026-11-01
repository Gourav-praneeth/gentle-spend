import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'

const installChoice = Promise.resolve({ outcome: 'accepted' as const, platform: 'web' })
const prompt = vi.fn().mockResolvedValue(undefined)

import { startInstallPromptCapture } from '../lib/install'
import { InstallSettings } from './InstallSettings'

describe('install settings', () => {
  beforeAll(() => startInstallPromptCapture())

  it('offers the captured browser install prompt', async () => {
    const event = new Event('beforeinstallprompt') as Event & { prompt: typeof prompt; userChoice: typeof installChoice }
    event.prompt = prompt
    event.userChoice = installChoice
    act(() => window.dispatchEvent(event))
    render(<InstallSettings />)

    fireEvent.click(screen.getByRole('button', { name: 'Install GentleSpend' }))

    await waitFor(() => expect(prompt).toHaveBeenCalled())
  })

  it('shows iPhone home-screen guidance when a native prompt is unavailable', () => {
    Object.defineProperty(navigator, 'userAgent', { configurable: true, value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })
    render(<InstallSettings />)

    expect(screen.getByText(/Open the Share menu/i)).toBeVisible()
    expect(screen.getByText(/Add to Home Screen/i)).toBeVisible()
  })
})
