import { db } from './db'
import { deleteQuickTemplate, finishOnboarding, loadSnapshot, restoreTransaction, saveCategory, saveQuickTemplate, saveTransaction, setCategoryArchived, softDeleteTransaction, updateSettings } from './repository'

describe('local repository', () => {
  beforeEach(async () => { await db.delete(); await db.open(); await finishOnboarding('USD', 200000, ['Groceries']) })
  afterAll(async () => { await db.delete() })

  it('finishes onboarding without seeding financial records', async () => {
    const snapshot = await loadSnapshot()
    expect(snapshot.transactions).toHaveLength(0)
    expect(snapshot.budgets).toHaveLength(0)
    expect(snapshot.recurring).toHaveLength(0)
    expect(snapshot.settings?.accentColor).toBe('#255F4B')
    expect(snapshot.categories.filter((category) => category.type === 'income').map((category) => category.name).sort()).toEqual(['Other income', 'Salary'])
  })

  it('persists app colors and safely defaults older or invalid local settings', async () => {
    await updateSettings({ accentColor: '#b45309' })
    expect((await loadSnapshot()).settings?.accentColor).toBe('#B45309')

    const current = await db.settings.get('profile')
    await db.settings.put({ ...current!, accentColor: undefined as unknown as string })
    expect((await loadSnapshot()).settings?.accentColor).toBe('#255F4B')

    await updateSettings({ accentColor: 'not-a-color' })
    expect((await loadSnapshot()).settings?.accentColor).toBe('#255F4B')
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

  it('creates, edits, archives, and restores categories without removing history', async () => {
    const category = await saveCategory({ name: 'Parking', type: 'expense', icon: 'Car', color: '#6689a8' })
    await saveTransaction({ type: 'expense', amountMinor: 1200, currency: 'USD', categoryId: category.id, merchant: 'Garage', note: '', occurredAt: new Date().toISOString() })
    await saveCategory({ id: category.id, name: 'Car parking', type: 'expense', icon: 'Car', color: '#6689a8' })
    await setCategoryArchived(category.id, true)
    let snapshot = await loadSnapshot()
    expect(snapshot.categories).toContainEqual(expect.objectContaining({ id: category.id, name: 'Car parking', archived: true }))
    expect(snapshot.transactions[0].categoryId).toBe(category.id)
    await setCategoryArchived(category.id, false)
    snapshot = await loadSnapshot()
    expect(snapshot.categories.find((item) => item.id === category.id)?.archived).toBe(false)
  })

  it('keeps one active category for each transaction type', async () => {
    const expense = (await loadSnapshot()).categories.find((item) => item.type === 'expense')!
    await expect(setCategoryArchived(expense.id, true)).rejects.toThrow('Keep at least one expense category active.')
  })
})
