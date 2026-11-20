import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { Session } from '@supabase/supabase-js'
import type { AppSettings, Category, Transaction } from '../lib/types'

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signInWithOAuth: vi.fn(),
  signOut: vi.fn(),
  syncAll: vi.fn(),
  clearLocalData: vi.fn(),
  clearCloudData: vi.fn(),
  downloadCsv: vi.fn(),
  changeCurrency: vi.fn(),
}))

vi.mock('../lib/supabase', () => ({
  buildAuthRedirectUrl: (origin: string, baseUrl: string) => new URL(baseUrl, `${origin}/`).toString(),
  isCloudConfigured: true,
  supabase: { auth: { getSession: mocks.getSession, onAuthStateChange: mocks.onAuthStateChange, signInWithOAuth: mocks.signInWithOAuth, signOut: mocks.signOut } },
}))
vi.mock('../lib/sync', () => ({ syncAll: mocks.syncAll }))
vi.mock('../lib/reset', () => ({ clearLocalData: mocks.clearLocalData, clearCloudData: mocks.clearCloudData }))
vi.mock('../lib/csv', async (importOriginal) => ({ ...await importOriginal<typeof import('../lib/csv')>(), downloadCsv: mocks.downloadCsv }))
vi.mock('../lib/repository', async (importOriginal) => ({ ...await importOriginal<typeof import('../lib/repository')>(), changeCurrency: mocks.changeCurrency }))

import { SettingsPage } from './SettingsPage'

const settings: AppSettings = { id: 'profile', currency: 'USD', monthlyLimitMinor: 250000, onboardingComplete: true, theme: 'system', accentColor: '#255F4B', recentCategoryIds: [], updatedAt: '2026-10-27T12:00:00.000Z' }
const session = { user: { id: 'user-one', email: 'gourav.finance@gmail.com', user_metadata: { full_name: 'Gourav Bhimavarapu', avatar_url: 'https://lh3.googleusercontent.com/a/gentle-spend-avatar' } } } as unknown as Session
const category: Category = { id: 'category-one', name: 'Food', icon: 'Utensils', color: '#72976f', type: 'expense', archived: false, updatedAt: '2026-10-27T12:00:00.000Z' }
const transactions: Transaction[] = [
  { id: 'old', type: 'expense', amountMinor: 500, currency: 'USD', categoryId: category.id, merchant: 'Older', note: '', occurredAt: '2026-10-01T12:00:00.000Z', createdAt: '2026-10-01T12:00:00.000Z', updatedAt: '2026-10-01T12:00:00.000Z' },
  { id: 'new', type: 'expense', amountMinor: 900, currency: 'USD', categoryId: category.id, merchant: 'Newer', note: '', occurredAt: '2026-10-02T12:00:00.000Z', createdAt: '2026-10-02T12:00:00.000Z', updatedAt: '2026-10-02T12:00:00.000Z' },
  { id: 'deleted', type: 'expense', amountMinor: 100, currency: 'USD', categoryId: category.id, merchant: 'Deleted', note: '', occurredAt: '2026-10-03T12:00:00.000Z', createdAt: '2026-10-03T12:00:00.000Z', updatedAt: '2026-10-03T12:00:00.000Z', deletedAt: '2026-10-04T12:00:00.000Z' },
]

function renderSettings(options: { items?: Transaction[]; onOpenBudgets?: () => void; onChanged?: () => Promise<void> } = {}) {
  return render(<SettingsPage settings={settings} categories={[category]} transactions={options.items ?? []} onChanged={options.onChanged ?? vi.fn().mockResolvedValue(undefined)} onOpenBudgets={options.onOpenBudgets ?? vi.fn()} />)
}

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
    mocks.changeCurrency.mockResolvedValue(undefined)
  })

  it('shows Google identity and synchronizes an existing session', async () => {
    mocks.getSession.mockResolvedValue({ data: { session }, error: null })
    renderSettings()

    await waitFor(() => expect(mocks.syncAll).toHaveBeenCalledWith(session.user))
    expect(await screen.findByText('Gourav Bhimavarapu')).toBeInTheDocument()
    expect(screen.getByText('gourav.finance@gmail.com')).toBeInTheDocument()
    expect(screen.getByText('Up to date')).toBeInTheDocument()
    expect(document.querySelector('.account-avatar img')).toHaveAttribute('src', 'https://lh3.googleusercontent.com/a/gentle-spend-avatar')
  })

  it('falls back safely when Google has no name or avatar', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: 'user-two', email: 'plain@gentlespend.app', user_metadata: {} } } }, error: null })
    renderSettings()

    expect(await screen.findByText('Google account')).toBeInTheDocument()
    expect(screen.getByText('plain@gentlespend.app')).toBeInTheDocument()
    expect(screen.getByText('P')).toBeInTheDocument()
  })

  it('shows a device-only account and launches Google sign-in', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
    renderSettings()

    expect(await screen.findByText('This device only')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /continue with google/i }))
    await waitFor(() => expect(mocks.signInWithOAuth).toHaveBeenCalled())
  })

  it('automatically retries a failed sync when connectivity returns', async () => {
    mocks.getSession.mockResolvedValue({ data: { session }, error: null })
    mocks.syncAll.mockRejectedValueOnce(new Error('Network unavailable')).mockResolvedValueOnce(undefined)
    renderSettings()

    expect(await screen.findByText('Needs attention')).toBeInTheDocument()
    window.dispatchEvent(new Event('online'))
    await waitFor(() => expect(mocks.syncAll).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('Up to date')).toBeInTheDocument()
  })

  it('shows an OAuth launch error instead of failing silently', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
    mocks.signInWithOAuth.mockResolvedValue({ error: new Error('Provider unavailable') })
    renderSettings()
    fireEvent.click(await screen.findByRole('button', { name: /continue with google/i }))
    await screen.findByText('Needs attention')
    fireEvent.click(screen.getByRole('button', { name: /account & sync/i }))

    expect(await screen.findByText('Needs attention')).toBeInTheDocument()
    expect(screen.getByText('Provider unavailable')).toBeInTheDocument()
  })

  it('opens focused views, restores focus, and opens Budgets', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
    const onOpenBudgets = vi.fn()
    renderSettings({ onOpenBudgets })
    const appearance = await screen.findByRole('button', { name: /appearance.*system theme/i })
    fireEvent.click(appearance)
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Appearance' }))
    fireEvent.click(screen.getByRole('button', { name: 'Back to settings' }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: /appearance.*system theme/i })))
    fireEvent.click(screen.getByRole('button', { name: /spending plan/i }))
    expect(onOpenBudgets).toHaveBeenCalled()
  })

  it('offers USD, INR, and Philippine peso and applies the selected currency', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
    const onChanged = vi.fn().mockResolvedValue(undefined)
    renderSettings({ onChanged })

    fireEvent.click(await screen.findByRole('button', { name: /currency.*us dollar/i }))
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Currency' }))
    expect(screen.getByRole('radio', { name: /us dollar/i })).toBeChecked()
    expect(screen.getByRole('radio', { name: /indian rupee/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: /philippine peso/i }))
    expect(screen.getByText('₱2,500.00')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Apply currency' }))

    await waitFor(() => expect(mocks.changeCurrency).toHaveBeenCalledWith('PHP'))
    expect(onChanged).toHaveBeenCalled()
    expect(await screen.findByText(/philippine peso is now your app currency/i)).toBeInTheDocument()
  })

  it('keeps the currency screen usable when saving fails', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
    mocks.changeCurrency.mockRejectedValueOnce(new Error('Could not save currency'))
    renderSettings()

    fireEvent.click(await screen.findByRole('button', { name: /currency.*us dollar/i }))
    fireEvent.click(screen.getByRole('radio', { name: /indian rupee/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Apply currency' }))

    expect(await screen.findByText('Could not save currency')).toHaveClass('error')
    expect(screen.getByRole('button', { name: 'Apply currency' })).toBeEnabled()
  })

  it('exports active transactions newest first', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
    renderSettings({ items: transactions })
    fireEvent.click(await screen.findByRole('button', { name: /data & privacy/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Export all transactions' }))

    expect(mocks.downloadCsv).toHaveBeenCalledTimes(1)
    const [contents, filename] = mocks.downloadCsv.mock.calls[0]
    expect(filename).toMatch(/^gentle-spend-all-transactions-\d{4}-\d{2}-\d{2}\.csv$/)
    expect(contents.indexOf('Newer')).toBeLessThan(contents.indexOf('Older'))
    expect(contents).not.toContain('Deleted')
  })

  it('requires typed confirmation before clearing device data', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
    renderSettings()
    fireEvent.click(await screen.findByRole('button', { name: /data & privacy/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Start fresh' }))
    const deleteButton = screen.getByRole('button', { name: 'Delete data' })
    expect(deleteButton).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Type DELETE to confirm'), { target: { value: 'DELETE' } })
    fireEvent.click(deleteButton)
    await waitFor(() => expect(mocks.clearLocalData).toHaveBeenCalled())
  })
})
