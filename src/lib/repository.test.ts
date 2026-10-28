import { db } from './db'
import { deleteQuickTemplate, finishOnboarding, loadSnapshot, restoreTransaction, saveQuickTemplate, saveTransaction, softDeleteTransaction } from './repository'

describe('local repository', () => {
  beforeEach(async () => { await db.delete(); await db.open(); await finishOnboarding('USD', 200000, ['Groceries']) })
  afterAll(async () => { await db.delete() })

  it('finishes onboarding without seeding financial records', async () => {
    const snapshot = await loadSnapshot()
    expect(snapshot.transactions).toHaveLength(0)
    expect(snapshot.budgets).toHaveLength(0)
    expect(snapshot.recurring).toHaveLength(0)
  })

  it('creates, updates, softly deletes, and restores a transaction', async () => {
    const category = (await loadSnapshot()).categories[0]
    const created = await saveTransaction({ type: 'expense', amountMinor: 1299, currency: 'USD', categoryId: category.id, merchant: 'Market', note: '', occurredAt: new Date().toISOString() })
    expect((await loadSnapshot()).transactions).toHaveLength(1)
    await saveTransaction({ ...created, amountMinor: 1599 })
    expect((await loadSnapshot()).transactions[0].amountMinor).toBe(1599)
    await softDeleteTransaction(created.id)
    expect((await loadSnapshot()).transactions).toHaveLength(0)
    await restoreTransaction(created.id)
    expect((await loadSnapshot()).transactions).toHaveLength(1)
  })

  it('saves, updates, and removes a quick-add template', async () => {
    const category = (await loadSnapshot()).categories[0]
    const saved = await saveQuickTemplate({ type: 'expense', amountMinor: 1299, currency: 'USD', categoryId: category.id, merchant: 'Market', note: '' })
    const updated = await saveQuickTemplate({ type: 'expense', amountMinor: 1599, currency: 'USD', categoryId: category.id, merchant: 'Market', note: 'Weekly shop' })
    expect(updated.id).toBe(saved.id)
    expect((await loadSnapshot()).templates).toEqual([expect.objectContaining({ id: saved.id, amountMinor: 1599, note: 'Weekly shop' })])
    await deleteQuickTemplate(saved.id)
    expect((await loadSnapshot()).templates).toHaveLength(0)
  })
})
