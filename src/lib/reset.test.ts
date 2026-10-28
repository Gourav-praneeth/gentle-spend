import { db } from './db'
import { finishOnboarding, loadSnapshot, saveQuickTemplate, saveTransaction } from './repository'
import { clearCloudData, clearLocalData } from './reset'

describe('workspace reset', () => {
  beforeEach(async () => { await db.delete(); await db.open(); await finishOnboarding('USD', 200000, ['Groceries']) })
  afterAll(async () => { await db.delete() })

  it('clears all local workspace data', async () => {
    const category = (await loadSnapshot()).categories[0]
    await saveTransaction({ type: 'expense', amountMinor: 1000, currency: 'USD', categoryId: category.id, merchant: 'Market', note: '', occurredAt: new Date().toISOString() })
    await saveQuickTemplate({ type: 'expense', amountMinor: 1000, currency: 'USD', categoryId: category.id, merchant: 'Market', note: '' })
    await clearLocalData()
    const snapshot = await loadSnapshot()
    expect(snapshot.settings).toBeUndefined()
    expect(snapshot.categories).toHaveLength(0)
    expect(snapshot.transactions).toHaveLength(0)
    expect(snapshot.templates).toHaveLength(0)
  })

  it('deletes user-owned cloud rows before the profile', async () => {
    const calls: string[] = []
    const client = { from: (table: string) => ({ delete: () => ({ eq: async (column: string, value: string) => { calls.push(`${table}:${column}:${value}`); return { error: null } } }) }) }
    await clearCloudData(client as never, 'user-one')
    expect(calls).toEqual(['transactions:user_id:user-one', 'category_budgets:user_id:user-one', 'recurring_rules:user_id:user-one', 'categories:user_id:user-one', 'profiles:id:user-one'])
  })
})
