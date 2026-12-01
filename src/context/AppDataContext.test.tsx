import { render, screen, waitFor } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  syncAll: vi.fn(),
}))

vi.mock('../lib/cloud-config', () => ({ isCloudConfigured: true }))
vi.mock('../lib/supabase', () => ({
  supabase: { auth: { getSession: mocks.getSession } },
}))
vi.mock('../lib/sync', () => ({ syncAll: mocks.syncAll }))

import { AppDataProvider, useAppData } from './AppDataContext'
import { db } from '../lib/db'
import { finishOnboarding, saveTransaction } from '../lib/repository'

function Probe() {
  const { loading, transactions } = useAppData()
  return <span>{loading ? 'Loading' : transactions.map((item) => item.merchant).sort().join(', ') || 'Ready'}</span>
}

const user = { id: 'returning-user', email: 'returning@gentlespend.app' }

async function saveMarket(merchant: string) {
  const category = (await db.categories.toArray())[0]
  return saveTransaction({ type: 'expense', amountMinor: 1299, currency: 'USD', categoryId: category.id, merchant, note: '', occurredAt: '2026-10-27T12:00:00.000Z' })
}

describe('app data cloud bootstrap', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
    await db.delete()
    await db.open()
  })

  afterAll(async () => { await db.delete() })

  it('shows saved transactions while cloud sync is pending and refreshes after sync', async () => {
    await finishOnboarding('USD', 250000, ['Groceries'])
    await saveMarket('Local market')
    mocks.getSession.mockResolvedValue({ data: { session: { user } }, error: null })
    let releaseSync!: () => void
    const waiting = new Promise<void>((resolve) => { releaseSync = resolve })
    mocks.syncAll.mockImplementation(async () => {
      await waiting
      await saveMarket('Cloud market')
    })

    render(<AppDataProvider><Probe /></AppDataProvider>)

    await waitFor(() => expect(mocks.syncAll).toHaveBeenCalledWith(user))
    expect(await screen.findByText('Local market')).toBeInTheDocument()
    window.dispatchEvent(new Event('online'))
    expect(mocks.syncAll).toHaveBeenCalledTimes(1)
    releaseSync()
    expect(await screen.findByText('Cloud market, Local market')).toBeInTheDocument()
  })

  it('waits for a signed-in cloud restore on a clean device', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user } }, error: null })
    let releaseSync!: () => void
    const waiting = new Promise<void>((resolve) => { releaseSync = resolve })
    mocks.syncAll.mockImplementation(async () => {
      await waiting
      await finishOnboarding('USD', 250000, ['Groceries'])
      await saveMarket('Restored market')
    })

    render(<AppDataProvider><Probe /></AppDataProvider>)

    await waitFor(() => expect(mocks.syncAll).toHaveBeenCalledWith(user))
    expect(screen.getByText('Loading')).toBeInTheDocument()
    releaseSync()
    expect(await screen.findByText('Restored market')).toBeInTheDocument()
  })

  it('continues with local data when cloud restoration is unavailable', async () => {
    mocks.getSession.mockRejectedValue(new Error('Network unavailable'))
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})

    render(<AppDataProvider><Probe /></AppDataProvider>)

    expect(await screen.findByText('Ready')).toBeInTheDocument()
    expect(warning).toHaveBeenCalled()
    warning.mockRestore()
  })
})
