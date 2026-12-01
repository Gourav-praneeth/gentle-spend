import type { User } from '@supabase/supabase-js'
import { db, PocketPulseDB } from './db'
import { finishOnboarding, loadSnapshot, saveTransaction } from './repository'
import { clearLocalData } from './reset'
import { pickLatest, syncAll, type SyncTable, type SyncTransport } from './sync'
import { runWorkspaceReset } from './workspace-sync'

const user = { id: '27559750-23b1-45cc-9160-1d2a9a1de8b5', email: 'gourav.finance@gmail.com' } as User

function makeTransport(initial?: {
  profile?: Record<string, unknown> | null
  rows?: Partial<Record<SyncTable, Record<string, unknown>[]>>
}) {
  let profile = initial?.profile ?? null
  const rows: Record<SyncTable, Record<string, unknown>[]> = {
    categories: initial?.rows?.categories ?? [],
    category_budgets: initial?.rows?.category_budgets ?? [],
    recurring_rules: initial?.rows?.recurring_rules ?? [],
    transactions: initial?.rows?.transactions ?? [],
  }
  const calls = { loadProfile: 0, saveProfile: 0, loadRows: 0, saveRows: 0 }
  const transport: SyncTransport = {
    async loadProfile() { calls.loadProfile += 1; return { data: profile, error: null } },
    async saveProfile(next) {
      calls.saveProfile += 1
      if (!profile || String(next.updated_at) > String(profile.updated_at)) profile = next
      return { error: null }
    },
    async loadRows(table) { calls.loadRows += 1; return { data: rows[table], error: null } },
    async saveRows(table, next) {
      calls.saveRows += 1
      const merged = new Map(rows[table].map((item) => [String(item.id), item]))
      for (const item of next) {
        if (table === 'transactions' && item.recurrence_occurrence) {
          const collision = [...merged.values()].find((row) => row.recurrence_occurrence === item.recurrence_occurrence && row.id !== item.id)
          if (collision) return { error: new Error('duplicate recurrence occurrence') }
        }
        const current = merged.get(String(item.id))
        if (!current || String(item.updated_at) > String(current.updated_at)) merged.set(String(item.id), item)
      }
      rows[table] = [...merged.values()]
      return { error: null }
    },
  }
  return { calls, get profile() { return profile }, rows, transport }
}

describe('sync conflict resolution', () => {
  it('keeps the record with the newest update timestamp', () => {
    const local = { id: 'one', updatedAt: '2026-10-16T10:00:00.000Z', value: 'local' }
    const remote = { id: 'one', updatedAt: '2026-10-16T11:00:00.000Z', value: 'remote' }
    expect(pickLatest(local, remote).value).toBe('remote')
    expect(pickLatest(remote, local).value).toBe('remote')
  })
})

describe('account synchronization', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(async () => { await db.delete() })

  it('migrates anonymous records to the first connected account without changing IDs', async () => {
    await finishOnboarding('USD', 300000, ['Groceries'])
    const category = (await loadSnapshot()).categories[0]
    const transaction = await saveTransaction({ type: 'expense', amountMinor: 1299, currency: 'USD', categoryId: category.id, merchant: 'Market', note: '', occurredAt: '2026-10-27T12:00:00.000Z' })
    const cloud = makeTransport()

    await syncAll(user, { online: true, transport: cloud.transport })

    expect(cloud.profile).toMatchObject({ id: user.id, currency: 'USD', monthly_limit_minor: 300000, theme: 'light', accent_color: '#255F4B' })
    expect(cloud.rows.transactions).toContainEqual(expect.objectContaining({ id: transaction.id, user_id: user.id, merchant: 'Market' }))
    expect((await db.settings.get('profile'))?.ownerId).toBe(user.id)
    expect((await db.transactions.get(transaction.id))?.ownerId).toBe(user.id)
  })

  it('hydrates a returning account when the local workspace is empty', async () => {
    const cloud = makeTransport({
      profile: { id: user.id, currency: 'USD', monthly_limit_minor: 250000, theme: 'dark', accent_color: '#8A3F5D', updated_at: '2026-10-27T10:00:00.000Z', deleted_at: null },
      rows: {
        categories: [{ id: 'e6f28521-574c-4a43-a983-9a975c0c25d8', user_id: user.id, name: 'Groceries', icon: 'ShoppingBasket', color: '#72976f', type: 'expense', archived: false, updated_at: '2026-10-27T10:00:00.000Z', deleted_at: null }],
        transactions: [{ id: 'a4a0b1d7-5f0f-4ffd-98ec-38881103476b', user_id: user.id, type: 'expense', amount_minor: 4250, currency: 'USD', category_id: 'e6f28521-574c-4a43-a983-9a975c0c25d8', merchant: 'Market', note: '', occurred_at: '2026-10-27T12:00:00.000Z', recurrence_id: null, recurrence_occurrence: null, created_at: '2026-10-27T12:00:00.000Z', updated_at: '2026-10-27T12:00:00.000Z', deleted_at: null }],
      },
    })

    await syncAll(user, { online: true, transport: cloud.transport })

    const snapshot = await loadSnapshot()
    expect(snapshot.settings).toMatchObject({ ownerId: user.id, monthlyLimitMinor: 250000, theme: 'light', accentColor: '#8A3F5D' })
    expect(snapshot.transactions).toHaveLength(1)
    expect(snapshot.transactions[0]).toMatchObject({ amountMinor: 4250, merchant: 'Market', ownerId: user.id })
  })

  it('preserves edits and new recurring entries made during a background sync', async () => {
    await finishOnboarding('USD', 300000, ['Groceries'])
    const category = (await loadSnapshot()).categories[0]
    const transaction = await saveTransaction({ type: 'expense', amountMinor: 1299, currency: 'USD', categoryId: category.id, merchant: 'Market', note: '', occurredAt: '2026-10-27T12:00:00.000Z' })
    const cloud = makeTransport()
    const transport: SyncTransport = {
      ...cloud.transport,
      async saveRows(table, rows) {
        if (table === 'transactions') {
          await db.transactions.update(transaction.id, { merchant: 'Edited during sync', updatedAt: '2099-10-27T12:00:00.000Z' })
          await saveTransaction({ ...transaction, id: undefined, recurrenceOccurrence: 'rule-one:2026-10-27' })
        }
        return cloud.transport.saveRows(table, rows)
      },
    }

    await syncAll(user, { online: true, transport })

    expect(await db.transactions.get(transaction.id)).toMatchObject({ merchant: 'Edited during sync' })
    expect(await db.transactions.where('recurrenceOccurrence').equals('rule-one:2026-10-27').count()).toBe(1)

    await syncAll(user, { online: true, transport: cloud.transport })
    expect(cloud.rows.transactions).toContainEqual(expect.objectContaining({ id: transaction.id, merchant: 'Edited during sync' }))
  })

  it('clears local data after an in-flight sync and blocks new syncs during the reset', async () => {
    await finishOnboarding('USD', 300000, ['Groceries'])
    const cloud = makeTransport()
    let releaseSync!: () => void
    const wait = new Promise<void>((resolve) => { releaseSync = resolve })
    const loadProfile = vi.fn(async () => {
      await wait
      return cloud.transport.loadProfile()
    })
    const options = { online: true, transport: { ...cloud.transport, loadProfile } }
    const syncing = syncAll(user, options)
    await vi.waitFor(() => expect(loadProfile).toHaveBeenCalled())

    const resetting = runWorkspaceReset(clearLocalData)
    await expect(syncAll(user, options)).rejects.toThrow(/reset/)
    releaseSync()
    await Promise.all([syncing, resetting])

    expect(await db.settings.get('profile')).toBeUndefined()
    expect(await db.categories.count()).toBe(0)
  })

  it('restores the newest records on a second device without creating duplicates', async () => {
    await finishOnboarding('USD', 300000, ['Groceries'])
    const category = (await loadSnapshot()).categories[0]
    const transaction = await saveTransaction({ id: 'a4a0b1d7-5f0f-4ffd-98ec-38881103476b', type: 'expense', amountMinor: 4250, currency: 'USD', categoryId: category.id, merchant: 'First device market', note: '', occurredAt: '2026-10-30T12:00:00.000Z', createdAt: '2026-10-30T12:00:00.000Z' })
    const cloud = makeTransport()
    await syncAll(user, { online: true, transport: cloud.transport })

    await db.delete()
    await db.open()
    await syncAll(user, { online: true, transport: cloud.transport })

    let snapshot = await loadSnapshot()
    expect(snapshot.settings).toMatchObject({ ownerId: user.id, onboardingComplete: true, monthlyLimitMinor: 300000 })
    expect(snapshot.transactions).toEqual([expect.objectContaining({ id: transaction.id, merchant: 'First device market', ownerId: user.id })])

    await saveTransaction({ ...snapshot.transactions[0], merchant: 'Updated on second device' })
    await db.transactions.update(transaction.id, { updatedAt: '2099-10-30T13:00:00.000Z' })
    await syncAll(user, { online: true, transport: cloud.transport })

    await db.delete()
    await db.open()
    await syncAll(user, { online: true, transport: cloud.transport })
    snapshot = await loadSnapshot()
    expect(snapshot.transactions).toHaveLength(1)
    expect(snapshot.transactions[0]).toMatchObject({ id: transaction.id, merchant: 'Updated on second device' })
  })

  it('reconciles legacy recurring duplicates by occurrence while preserving the cloud ID', async () => {
    await finishOnboarding('USD', 300000, ['Groceries'])
    const category = (await loadSnapshot()).categories.find((item) => item.type === 'expense')!
    const occurrence = 'rule-one:2026-11-05'
    const local = await saveTransaction({ id: 'b2a04b29-b97f-4e1d-a07e-a32654306ddd', type: 'expense', amountMinor: 1699, currency: 'USD', categoryId: category.id, merchant: 'Updated offline', note: '', occurredAt: '2026-11-05T12:00:00.000Z', recurrenceId: 'rule-one', recurrenceOccurrence: occurrence, createdAt: '2026-11-05T12:00:00.000Z' })
    await db.transactions.update(local.id, { updatedAt: '2026-11-05T14:00:00.000Z' })
    const cloudId = 'a4a0b1d7-5f0f-4ffd-98ec-38881103476b'
    const cloud = makeTransport({ rows: { transactions: [{ id: cloudId, user_id: user.id, type: 'expense', amount_minor: 1499, currency: 'USD', category_id: category.id, merchant: 'Older cloud copy', note: '', occurred_at: '2026-11-05T12:00:00.000Z', recurrence_id: 'rule-one', recurrence_occurrence: occurrence, created_at: '2026-11-05T12:00:00.000Z', updated_at: '2026-11-05T13:00:00.000Z', deleted_at: null }] } })

    await syncAll(user, { online: true, transport: cloud.transport })

    expect(cloud.rows.transactions).toEqual([expect.objectContaining({ id: cloudId, merchant: 'Updated offline', recurrence_occurrence: occurrence })])
    expect(await db.transactions.get(local.id)).toBeUndefined()
    expect(await db.transactions.get(cloudId)).toMatchObject({ merchant: 'Updated offline', recurrenceOccurrence: occurrence })
    expect((await db.transactions.where('recurrenceOccurrence').equals(occurrence).toArray())).toHaveLength(1)
  })

  it('converges simultaneous device edits on the newest timestamp', async () => {
    const deviceA = new PocketPulseDB('gentle-spend-sync-device-a')
    const deviceB = new PocketPulseDB('gentle-spend-sync-device-b')
    await Promise.all([deviceA.open(), deviceB.open()])
    const categoryId = 'e6f28521-574c-4a43-a983-9a975c0c25d8'
    const transactionId = 'a4a0b1d7-5f0f-4ffd-98ec-38881103476b'
    const profile = { id: 'profile' as const, ownerId: user.id, currency: 'USD', monthlyLimitMinor: 300000, onboardingComplete: true, theme: 'system' as const, accentColor: '#255F4B', recentCategoryIds: [], updatedAt: '2026-11-05T10:00:00.000Z' }
    const category = { id: categoryId, ownerId: user.id, name: 'Groceries', icon: 'ShoppingBasket', color: '#72976f', type: 'expense' as const, archived: false, updatedAt: '2026-11-05T10:00:00.000Z' }
    const baseTransaction = { id: transactionId, ownerId: user.id, type: 'expense' as const, amountMinor: 4250, currency: 'USD', categoryId, merchant: 'Original market', note: '', occurredAt: '2026-11-05T12:00:00.000Z', createdAt: '2026-11-05T12:00:00.000Z', updatedAt: '2026-11-05T10:00:00.000Z' }
    await Promise.all([
      deviceA.settings.put({ ...profile, monthlyLimitMinor: 325000, updatedAt: '2026-11-05T12:00:00.000Z' }),
      deviceB.settings.put({ ...profile, monthlyLimitMinor: 310000, updatedAt: '2026-11-05T11:00:00.000Z' }),
      deviceA.categories.put(category), deviceB.categories.put(category),
      deviceA.transactions.put({ ...baseTransaction, merchant: 'Newest device edit', updatedAt: '2026-11-05T12:00:00.000Z' }),
      deviceB.transactions.put({ ...baseTransaction, merchant: 'Older device edit', updatedAt: '2026-11-05T11:00:00.000Z' }),
    ])
    const cloud = makeTransport({
      profile: { id: user.id, currency: 'USD', monthly_limit_minor: 300000, theme: 'system', accent_color: '#255F4B', updated_at: profile.updatedAt, deleted_at: null },
      rows: {
        categories: [{ id: category.id, user_id: user.id, name: category.name, icon: category.icon, color: category.color, type: category.type, archived: false, updated_at: category.updatedAt, deleted_at: null }],
        transactions: [{ id: baseTransaction.id, user_id: user.id, type: baseTransaction.type, amount_minor: baseTransaction.amountMinor, currency: baseTransaction.currency, category_id: category.id, merchant: baseTransaction.merchant, note: '', occurred_at: baseTransaction.occurredAt, recurrence_id: null, recurrence_occurrence: null, created_at: baseTransaction.createdAt, updated_at: baseTransaction.updatedAt, deleted_at: null }],
      },
    })
    let transactionLoads = 0
    let releaseLoads!: () => void
    const bothLoaded = new Promise<void>((resolve) => { releaseLoads = resolve })
    const concurrentTransport: SyncTransport = {
      ...cloud.transport,
      async loadRows(table) {
        const result = await cloud.transport.loadRows(table)
        if (table === 'transactions' && transactionLoads < 2) {
          transactionLoads += 1
          if (transactionLoads === 2) releaseLoads()
          await bothLoaded
        }
        return result
      },
    }

    await Promise.all([
      syncAll(user, { online: true, transport: concurrentTransport, database: deviceA }),
      syncAll(user, { online: true, transport: concurrentTransport, database: deviceB }),
    ])

    expect(cloud.profile).toMatchObject({ monthly_limit_minor: 325000, updated_at: '2026-11-05T12:00:00.000Z' })
    expect(cloud.rows.transactions).toContainEqual(expect.objectContaining({ merchant: 'Newest device edit', updated_at: '2026-11-05T12:00:00.000Z' }))

    await syncAll(user, { online: true, transport: cloud.transport, database: deviceA })
    await syncAll(user, { online: true, transport: cloud.transport, database: deviceB })
    expect(await deviceA.transactions.get(transactionId)).toMatchObject({ merchant: 'Newest device edit', updatedAt: '2026-11-05T12:00:00.000Z' })
    expect(await deviceB.transactions.get(transactionId)).toMatchObject({ merchant: 'Newest device edit', updatedAt: '2026-11-05T12:00:00.000Z' })
    expect((await deviceA.settings.get('profile'))?.monthlyLimitMinor).toBe(325000)
    expect((await deviceB.settings.get('profile'))?.monthlyLimitMinor).toBe(325000)

    deviceA.close(); deviceB.close()
    await Promise.all([deviceA.delete(), deviceB.delete()])
  })

  it('defaults older cloud profiles that do not have an accent color', async () => {
    const cloud = makeTransport({ profile: { id: user.id, currency: 'USD', monthly_limit_minor: 250000, theme: 'system', updated_at: '2026-10-27T10:00:00.000Z', deleted_at: null } })

    await syncAll(user, { online: true, transport: cloud.transport })

    expect((await db.settings.get('profile'))?.accentColor).toBe('#255F4B')
  })

  it('never uploads a workspace owned by a different account', async () => {
    await finishOnboarding('USD', 300000, ['Groceries'])
    await db.settings.update('profile', { ownerId: 'another-user' })
    const cloud = makeTransport()

    await expect(syncAll(user, { online: true, transport: cloud.transport })).rejects.toThrow(/another Google account/i)
    expect(cloud.calls.loadProfile).toBe(0)
    expect(cloud.calls.saveRows).toBe(0)
    expect((await db.settings.get('profile'))?.ownerId).toBe('another-user')
  })

  it('stops before contacting the cloud while offline', async () => {
    const cloud = makeTransport()
    await expect(syncAll(user, { online: false, transport: cloud.transport })).rejects.toThrow('You are offline.')
    expect(cloud.calls).toEqual({ loadProfile: 0, saveProfile: 0, loadRows: 0, saveRows: 0 })
  })

  it('preserves a newer remote deletion tombstone', async () => {
    await finishOnboarding('USD', 300000, ['Groceries'])
    const category = (await loadSnapshot()).categories[0]
    const transaction = await saveTransaction({ id: 'c770dc1a-2226-437c-bb22-9ad860a9e963', type: 'expense', amountMinor: 1299, currency: 'USD', categoryId: category.id, merchant: 'Market', note: '', occurredAt: '2026-10-27T12:00:00.000Z', createdAt: '2026-10-27T12:00:00.000Z' })
    const cloud = makeTransport({ rows: { transactions: [{ id: transaction.id, user_id: user.id, type: 'expense', amount_minor: 1299, currency: 'USD', category_id: category.id, merchant: 'Market', note: '', occurred_at: transaction.occurredAt, recurrence_id: null, recurrence_occurrence: null, created_at: transaction.createdAt, updated_at: '2099-10-27T13:00:00.000Z', deleted_at: '2099-10-27T13:00:00.000Z' }] } })

    await syncAll(user, { online: true, transport: cloud.transport })

    expect((await loadSnapshot()).transactions).toHaveLength(0)
    expect((await db.transactions.get(transaction.id))?.deletedAt).toBe('2099-10-27T13:00:00.000Z')
  })

  it('allows a newer restore to supersede an older deletion tombstone', async () => {
    await finishOnboarding('USD', 300000, ['Groceries'])
    const category = (await loadSnapshot()).categories[0]
    const transaction = await saveTransaction({ id: '4f507b60-b9ea-4cf8-b6da-036de365bf93', type: 'expense', amountMinor: 1299, currency: 'USD', categoryId: category.id, merchant: 'Restored market', note: '', occurredAt: '2026-11-05T12:00:00.000Z', createdAt: '2026-11-05T12:00:00.000Z' })
    await db.transactions.update(transaction.id, { updatedAt: '2099-11-05T14:00:00.000Z', deletedAt: undefined })
    const cloud = makeTransport({ rows: { transactions: [{ id: transaction.id, user_id: user.id, type: 'expense', amount_minor: 1299, currency: 'USD', category_id: category.id, merchant: 'Deleted market', note: '', occurred_at: transaction.occurredAt, recurrence_id: null, recurrence_occurrence: null, created_at: transaction.createdAt, updated_at: '2099-11-05T13:00:00.000Z', deleted_at: '2099-11-05T13:00:00.000Z' }] } })

    await syncAll(user, { online: true, transport: cloud.transport })

    expect((await loadSnapshot()).transactions).toEqual([expect.objectContaining({ id: transaction.id, merchant: 'Restored market' })])
    expect((await db.transactions.get(transaction.id))?.deletedAt).toBeUndefined()
    expect(cloud.rows.transactions).toContainEqual(expect.objectContaining({ id: transaction.id, deleted_at: null, updated_at: '2099-11-05T14:00:00.000Z' }))
  })
})
