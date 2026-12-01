import { db } from './db'
import { makeDefaultCategories } from './defaults'
import type { AppSettings, Category, CategoryBudget, QuickTemplate, RecurringRule, Transaction } from './types'
import { advanceRecurringDate, calendarDate, dueDates, recurringOccurrenceId } from './recurring'
import { DEFAULT_ACCENT_COLOR, normalizeAccentColor } from './accent'
import { isSupportedCurrency, type SupportedCurrency } from './currency'

export interface AppSnapshot {
  settings?: AppSettings
  categories: Category[]
  transactions: Transaction[]
  budgets: CategoryBudget[]
  recurring: RecurringRule[]
  templates: QuickTemplate[]
}

export async function loadSnapshot(): Promise<AppSnapshot> {
  const [settings, categories, transactions, budgets, recurring, templates] = await Promise.all([
    db.settings.get('profile'), db.categories.toArray(), db.transactions.toArray(), db.budgets.toArray(), db.recurring.toArray(), db.templates.toArray(),
  ])
  const normalizedSettings = settings ? { ...settings, theme: 'light' as const, accentColor: normalizeAccentColor(settings.accentColor), updatedAt: settings.theme === 'light' ? settings.updatedAt : new Date().toISOString() } : undefined
  if (normalizedSettings && settings?.theme !== 'light') await db.settings.put(normalizedSettings)
  return {
    settings: normalizedSettings,
    categories: categories.filter((item) => !item.deletedAt),
    transactions: transactions.filter((item) => !item.deletedAt).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    budgets: budgets.filter((item) => !item.deletedAt),
    recurring: recurring.filter((item) => !item.deletedAt),
    templates: templates.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  }
}

export async function finishOnboarding(currency: string, monthlyLimitMinor: number, categoryNames: string[]) {
  const now = new Date().toISOString()
  const settings: AppSettings = {
    id: 'profile', currency, monthlyLimitMinor, onboardingComplete: true, theme: 'light', accentColor: DEFAULT_ACCENT_COLOR, recentCategoryIds: [], updatedAt: now,
  }
  await db.transaction('rw', [db.settings, db.categories], async () => {
    await db.settings.put(settings)
    if ((await db.categories.count()) === 0) await db.categories.bulkPut(makeDefaultCategories(categoryNames))
  })
}

export async function updateSettings(changes: Partial<AppSettings>) {
  const current = await db.settings.get('profile')
  if (!current) return
  const next = { ...changes, theme: 'light' as const, ...(changes.accentColor ? { accentColor: normalizeAccentColor(changes.accentColor) } : {}) }
  await db.settings.put({ ...current, ...next, updatedAt: new Date().toISOString() })
}

export async function changeCurrency(currency: SupportedCurrency) {
  if (!isSupportedCurrency(currency)) throw new Error('Choose a supported currency.')
  const now = new Date().toISOString()
  await db.transaction('rw', [db.settings, db.transactions, db.recurring, db.templates], async () => {
    const [settings, transactions, recurring, templates] = await Promise.all([
      db.settings.get('profile'), db.transactions.toArray(), db.recurring.toArray(), db.templates.toArray(),
    ])
    if (!settings) throw new Error('Finish setup before changing currency.')
    await db.settings.put({ ...settings, currency, updatedAt: now })
    if (transactions.length) await db.transactions.bulkPut(transactions.map((item) => ({ ...item, currency, updatedAt: now })))
    if (recurring.length) await db.recurring.bulkPut(recurring.map((item) => ({ ...item, currency, updatedAt: now })))
    if (templates.length) await db.templates.bulkPut(templates.map((item) => ({ ...item, currency, updatedAt: now })))
  })
}

export async function saveCategory(input: Pick<Category, 'name' | 'icon' | 'color' | 'type'> & { id?: string }) {
  const name = input.name.trim()
  if (!name) throw new Error('Category name is required.')
  const duplicate = (await db.categories.toArray()).find((item) => !item.deletedAt && item.id !== input.id && item.type === input.type && item.name.toLowerCase() === name.toLowerCase())
  if (duplicate) throw new Error('A category with this name already exists.')
  const existing = input.id ? await db.categories.get(input.id) : undefined
  const settings = await db.settings.get('profile')
  const category: Category = {
    ...existing,
    ...input,
    id: existing?.id ?? crypto.randomUUID(),
    name,
    archived: existing?.archived ?? false,
    ownerId: existing?.ownerId ?? settings?.ownerId,
    updatedAt: new Date().toISOString(),
  }
  await db.categories.put(category)
  return category
}

export async function setCategoryArchived(id: string, archived: boolean) {
  const category = await db.categories.get(id)
  if (!category || category.deletedAt) return
  if (archived) {
    const activeForType = (await db.categories.toArray()).filter((item) => !item.deletedAt && !item.archived && item.type === category.type)
    if (activeForType.length <= 1) throw new Error(`Keep at least one ${category.type} category active.`)
  }
  await db.categories.put({ ...category, archived, updatedAt: new Date().toISOString() })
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

export async function saveQuickTemplate(input: Omit<QuickTemplate, 'id' | 'updatedAt' | 'ownerId'> & { id?: string }) {
  const settings = await db.settings.get('profile')
  const existing = input.id ? await db.templates.get(input.id) : await db.templates
    .filter((item) => item.type === input.type && item.categoryId === input.categoryId && item.merchant.toLowerCase() === input.merchant.toLowerCase())
    .first()
  const template: QuickTemplate = { ...input, id: existing?.id ?? crypto.randomUUID(), ownerId: settings?.ownerId, updatedAt: new Date().toISOString() }
  await db.templates.put(template)
  return template
}

export async function deleteQuickTemplate(id: string) {
  await db.templates.delete(id)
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

export async function saveRecurringRule(input: Omit<RecurringRule, 'id' | 'updatedAt' | 'nextDueDate'> & { id?: string; nextDueDate?: string }) {
  const now = new Date().toISOString()
  const existing = input.id ? await db.recurring.get(input.id) : undefined
  const scheduleChanged = Boolean(existing && (existing.startDate !== input.startDate || existing.frequency !== input.frequency))
  const rule: RecurringRule = { ...input, id: input.id ?? crypto.randomUUID(), nextDueDate: scheduleChanged ? input.startDate : input.nextDueDate ?? input.startDate, updatedAt: now }
  await db.recurring.put(rule)
  return rule
}

export async function toggleRecurringRule(id: string, paused: boolean) {
  const rule = await db.recurring.get(id)
  if (rule) await db.recurring.put({ ...rule, paused, updatedAt: new Date().toISOString() })
}

export async function deleteRecurringRule(id: string) {
  const rule = await db.recurring.get(id)
  if (rule) { const now = new Date().toISOString(); await db.recurring.put({ ...rule, deletedAt: now, updatedAt: now }) }
}

export async function materializeDueRecurring(today = calendarDate()) {
  const rules = (await db.recurring.toArray()).filter((rule) => !rule.deletedAt && !rule.paused)
  for (const rule of rules) {
    const dates = dueDates(rule.nextDueDate, rule.frequency, today, rule.endDate, rule.startDate)
    if (!dates.length) continue
    const occurrenceIds = new Map(await Promise.all(dates.map(async (date) => [date, await recurringOccurrenceId(rule.id, date)] as const)))
    await db.transaction('rw', [db.transactions, db.recurring], async () => {
      const current = await db.recurring.get(rule.id)
      if (!current || current.updatedAt !== rule.updatedAt || current.nextDueDate !== rule.nextDueDate) return
      for (const date of dates) {
        const occurrence = `${rule.id}:${date}`
        if (await db.transactions.where('recurrenceOccurrence').equals(occurrence).first()) continue
        const now = new Date().toISOString()
        await db.transactions.put({ id: occurrenceIds.get(date)!, type: rule.type, amountMinor: rule.amountMinor, currency: rule.currency, categoryId: rule.categoryId, merchant: rule.merchant, note: rule.note, occurredAt: `${date}T12:00:00.000Z`, recurrenceId: rule.id, recurrenceOccurrence: occurrence, createdAt: now, updatedAt: now })
      }
      const last = dates[dates.length - 1]
      await db.recurring.put({ ...rule, nextDueDate: advanceRecurringDate(last, rule.frequency, rule.startDate), updatedAt: new Date().toISOString() })
    })
  }
}
