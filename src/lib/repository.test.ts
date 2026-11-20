import { db } from './db'
import { changeCurrency, deleteQuickTemplate, finishOnboarding, loadSnapshot, materializeDueRecurring, restoreTransaction, saveCategory, saveQuickTemplate, saveRecurringRule, saveTransaction, setCategoryArchived, softDeleteTransaction, toggleRecurringRule, updateSettings } from './repository'

describe('local repository', () => {
  beforeEach(async () => { await db.delete(); await db.open(); await finishOnboarding('USD', 200000, ['Groceries']) })
  afterAll(async () => { await db.delete() })

  it('finishes onboarding without seeding financial records', async () => {
    const snapshot = await loadSnapshot()
    expect(snapshot.transactions).toHaveLength(0)
    expect(snapshot.budgets).toHaveLength(0)
    expect(snapshot.recurring).toHaveLength(0)
    expect(snapshot.settings?.theme).toBe('light')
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

  it('normalizes old theme preferences to light mode', async () => {
    await db.settings.update('profile', { theme: 'dark' })
    expect((await loadSnapshot()).settings?.theme).toBe('light')
    expect((await db.settings.get('profile'))?.theme).toBe('light')

    await updateSettings({ theme: 'system' })
    expect((await db.settings.get('profile'))?.theme).toBe('light')
  })

  it('changes the app currency without changing stored amounts', async () => {
    const category = (await loadSnapshot()).categories[0]
    const transaction = await saveTransaction({ type: 'expense', amountMinor: 1299, currency: 'USD', categoryId: category.id, merchant: 'Market', note: '', occurredAt: '2026-11-20T12:00:00.000Z' })
    const rule = await saveRecurringRule({ type: 'expense', amountMinor: 4999, currency: 'USD', categoryId: category.id, merchant: 'Phone plan', note: '', frequency: 'monthly', startDate: '2026-12-01', paused: false })
    const template = await saveQuickTemplate({ type: 'expense', amountMinor: 750, currency: 'USD', categoryId: category.id, merchant: 'Coffee', note: '' })

    await changeCurrency('PHP')

    expect((await db.settings.get('profile'))?.currency).toBe('PHP')
    expect(await db.transactions.get(transaction.id)).toMatchObject({ currency: 'PHP', amountMinor: 1299 })
    expect(await db.recurring.get(rule.id)).toMatchObject({ currency: 'PHP', amountMinor: 4999 })
    expect(await db.templates.get(template.id)).toMatchObject({ currency: 'PHP', amountMinor: 750 })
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

  it('recovers every missed month once and preserves month-end schedules', async () => {
    const category = (await loadSnapshot()).categories.find((item) => item.type === 'expense')!
    const rule = await saveRecurringRule({ type: 'expense', amountMinor: 160000, currency: 'USD', categoryId: category.id, merchant: 'Rent', note: '', frequency: 'monthly', startDate: '2026-01-31', paused: false })

    await materializeDueRecurring('2026-04-30')
    await materializeDueRecurring('2026-04-30')

    const occurrences = (await db.transactions.toArray()).map((item) => item.recurrenceOccurrence).sort()
    expect(occurrences).toEqual([
      `${rule.id}:2026-01-31`, `${rule.id}:2026-02-28`, `${rule.id}:2026-03-31`, `${rule.id}:2026-04-30`,
    ])
    expect(new Set((await db.transactions.toArray()).map((item) => item.id)).size).toBe(4)
    expect((await db.recurring.get(rule.id))?.nextDueDate).toBe('2026-05-31')
  })

  it('catches up paused rules after they resume', async () => {
    const category = (await loadSnapshot()).categories.find((item) => item.type === 'expense')!
    const rule = await saveRecurringRule({ type: 'expense', amountMinor: 1499, currency: 'USD', categoryId: category.id, merchant: 'Streamly', note: '', frequency: 'monthly', startDate: '2026-01-15', paused: true })
    await materializeDueRecurring('2026-03-20')
    expect(await db.transactions.count()).toBe(0)

    await toggleRecurringRule(rule.id, false)
    await materializeDueRecurring('2026-03-20')
    expect((await db.transactions.toArray()).map((item) => item.recurrenceOccurrence).sort()).toEqual([
      `${rule.id}:2026-01-15`, `${rule.id}:2026-02-15`, `${rule.id}:2026-03-15`,
    ])
  })

  it('resets the generation cursor when a recurring schedule changes', async () => {
    const category = (await loadSnapshot()).categories.find((item) => item.type === 'expense')!
    const rule = await saveRecurringRule({ type: 'expense', amountMinor: 1200, currency: 'USD', categoryId: category.id, merchant: 'Pass', note: '', frequency: 'monthly', startDate: '2026-01-10', paused: false })
    await materializeDueRecurring('2026-02-20')
    const edited = await saveRecurringRule({ ...rule, frequency: 'weekly', startDate: '2026-03-06', nextDueDate: '2026-03-10' })
    expect(edited.nextDueDate).toBe('2026-03-06')
  })
})
