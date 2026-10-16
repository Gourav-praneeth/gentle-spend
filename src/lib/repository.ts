import { db } from './db'
import { makeDefaultCategories } from './defaults'
import type { AppSettings, Category, CategoryBudget, RecurringRule, Transaction } from './types'

export interface AppSnapshot {
  settings?: AppSettings
  categories: Category[]
  transactions: Transaction[]
  budgets: CategoryBudget[]
  recurring: RecurringRule[]
}

export async function loadSnapshot(): Promise<AppSnapshot> {
  const [settings, categories, transactions, budgets, recurring] = await Promise.all([
    db.settings.get('profile'), db.categories.toArray(), db.transactions.toArray(), db.budgets.toArray(), db.recurring.toArray(),
  ])
  return {
    settings,
    categories: categories.filter((item) => !item.deletedAt),
    transactions: transactions.filter((item) => !item.deletedAt).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    budgets: budgets.filter((item) => !item.deletedAt),
    recurring: recurring.filter((item) => !item.deletedAt),
  }
}

export async function finishOnboarding(currency: string, monthlyLimitMinor: number, categoryNames: string[]) {
  const now = new Date().toISOString()
  const settings: AppSettings = {
    id: 'profile', currency, monthlyLimitMinor, onboardingComplete: true, theme: 'system', recentCategoryIds: [], updatedAt: now,
  }
  await db.transaction('rw', [db.settings, db.categories], async () => {
    await db.settings.put(settings)
    if ((await db.categories.count()) === 0) await db.categories.bulkPut(makeDefaultCategories(categoryNames))
  })
}

export async function updateSettings(changes: Partial<AppSettings>) {
  const current = await db.settings.get('profile')
  if (!current) return
  await db.settings.put({ ...current, ...changes, updatedAt: new Date().toISOString() })
}

export async function saveTransaction(input: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'> & { id?: string; createdAt?: string }) {
  const now = new Date().toISOString()
  const item: Transaction = { ...input, id: input.id ?? crypto.randomUUID(), createdAt: input.createdAt ?? now, updatedAt: now }
  await db.transaction('rw', [db.transactions, db.settings], async () => {
    await db.transactions.put(item)
    const settings = await db.settings.get('profile')
    if (settings) {
      const recentCategoryIds = [item.categoryId, ...settings.recentCategoryIds.filter((id) => id !== item.categoryId)].slice(0, 4)
      await db.settings.put({ ...settings, recentCategoryIds, updatedAt: now })
    }
  })
  return item
}

export async function softDeleteTransaction(id: string) {
  const item = await db.transactions.get(id)
  if (!item) return
  const now = new Date().toISOString()
  await db.transactions.put({ ...item, deletedAt: now, updatedAt: now })
}

export async function restoreTransaction(id: string) {
  const item = await db.transactions.get(id)
  if (!item) return
  const active = { ...item, deletedAt: undefined, updatedAt: new Date().toISOString() }
  await db.transactions.put(active)
}

export async function saveCategoryBudget(categoryId: string, month: string, limitMinor: number) {
  const id = `${month}:${categoryId}`
  await db.budgets.put({ id, categoryId, month, limitMinor, updatedAt: new Date().toISOString() })
}
