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

function Probe() {
  const { loading } = useAppData()
  return <span>{loading ? 'Loading' : 'Ready'}</span>
}

describe('app data cloud bootstrap', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
    await db.delete()
    await db.open()
  })

  afterAll(async () => { await db.delete() })

  it('synchronizes an existing session before showing a clean device', async () => {
    const user = { id: 'returning-user', email: 'returning@gentlespend.app' }
    mocks.getSession.mockResolvedValue({ data: { session: { user } }, error: null })
    mocks.syncAll.mockResolvedValue(undefined)

    render(<AppDataProvider><Probe /></AppDataProvider>)

    await waitFor(() => expect(mocks.syncAll).toHaveBeenCalledWith(user))
    expect(await screen.findByText('Ready')).toBeInTheDocument()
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
