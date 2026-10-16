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
