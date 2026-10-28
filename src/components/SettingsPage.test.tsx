import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { Session } from '@supabase/supabase-js'
import type { AppSettings } from '../lib/types'

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signInWithOAuth: vi.fn(),
  signOut: vi.fn(),
  syncAll: vi.fn(),
  clearLocalData: vi.fn(),
  clearCloudData: vi.fn(),
}))

vi.mock('../lib/supabase', () => ({
  buildAuthRedirectUrl: (origin: string, baseUrl: string) => new URL(baseUrl, `${origin}/`).toString(),
  isCloudConfigured: true,
  supabase: { auth: { getSession: mocks.getSession, onAuthStateChange: mocks.onAuthStateChange, signInWithOAuth: mocks.signInWithOAuth, signOut: mocks.signOut } },
}))
vi.mock('../lib/sync', () => ({ syncAll: mocks.syncAll }))
vi.mock('../lib/reset', () => ({ clearLocalData: mocks.clearLocalData, clearCloudData: mocks.clearCloudData }))

import { SettingsPage } from './SettingsPage'

const settings: AppSettings = { id: 'profile', currency: 'USD', monthlyLimitMinor: 250000, onboardingComplete: true, theme: 'system', accentColor: '#255F4B', recentCategoryIds: [], updatedAt: '2026-10-27T12:00:00.000Z' }
const session = { user: { id: 'user-one', email: 'gourav.finance@gmail.com' } } as Session

describe('Settings cloud sync', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
    mocks.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } })
    mocks.signInWithOAuth.mockResolvedValue({ error: null })
    mocks.signOut.mockResolvedValue({ error: null })
    mocks.syncAll.mockResolvedValue(undefined)
    mocks.clearLocalData.mockResolvedValue(undefined)
    mocks.clearCloudData.mockResolvedValue(undefined)
  })

  it('synchronizes an existing session when Settings opens', async () => {
    mocks.getSession.mockResolvedValue({ data: { session }, error: null })
    const onChanged = vi.fn().mockResolvedValue(undefined)

    render(<SettingsPage settings={settings} categories={[]} onChanged={onChanged} />)

    await waitFor(() => expect(mocks.syncAll).toHaveBeenCalledWith(session.user))
    expect(await screen.findByText('Up to date')).toBeInTheDocument()
    expect(screen.getByText(/gourav.finance@gmail.com/)).toBeInTheDocument()
    expect(onChanged).toHaveBeenCalled()
  })

  it('automatically retries a failed sync when connectivity returns', async () => {
    mocks.getSession.mockResolvedValue({ data: { session }, error: null })
    mocks.syncAll.mockRejectedValueOnce(new Error('Network unavailable')).mockResolvedValueOnce(undefined)

    render(<SettingsPage settings={settings} categories={[]} onChanged={vi.fn().mockResolvedValue(undefined)} />)

    expect(await screen.findByText('Needs attention')).toBeInTheDocument()
    window.dispatchEvent(new Event('online'))
    await waitFor(() => expect(mocks.syncAll).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('Up to date')).toBeInTheDocument()
  })

  it('shows an OAuth launch error instead of failing silently', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
    mocks.signInWithOAuth.mockResolvedValue({ error: new Error('Provider unavailable') })

    render(<SettingsPage settings={settings} categories={[]} onChanged={vi.fn().mockResolvedValue(undefined)} />)
    fireEvent.click(await screen.findByRole('button', { name: /continue with google/i }))

    expect(await screen.findByText('Needs attention')).toBeInTheDocument()
    expect(screen.getByText('Provider unavailable')).toBeInTheDocument()
  })

  it('requires typed confirmation before clearing device data', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
    const onChanged = vi.fn().mockResolvedValue(undefined)
    render(<SettingsPage settings={settings} categories={[]} onChanged={onChanged} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Start fresh' }))
    const deleteButton = screen.getByRole('button', { name: 'Delete data' })
    expect(deleteButton).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Type DELETE to confirm'), { target: { value: 'DELETE' } })
    fireEvent.click(deleteButton)
    await waitFor(() => expect(mocks.clearLocalData).toHaveBeenCalled())
    expect(onChanged).toHaveBeenCalled()
  })
})
