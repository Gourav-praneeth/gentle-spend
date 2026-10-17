import type { User } from '@supabase/supabase-js'
import { db } from './db'
import { supabase } from './supabase'
import type { AppSettings, Category, CategoryBudget, RecurringRule, Transaction } from './types'

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'failed' | 'offline'

export function pickLatest<T extends { updatedAt: string }>(local: T, remote: T): T {
  return remote.updatedAt > local.updatedAt ? remote : local
}

const snake = (item: Category | CategoryBudget | RecurringRule | Transaction, userId: string) => {
  const common = { id: item.id, user_id: userId, updated_at: item.updatedAt, deleted_at: item.deletedAt ?? null }
  if ('occurredAt' in item) return { ...common, type: item.type, amount_minor: item.amountMinor, currency: item.currency, category_id: item.categoryId, merchant: item.merchant, note: item.note, occurred_at: item.occurredAt, recurrence_id: item.recurrenceId ?? null, recurrence_occurrence: item.recurrenceOccurrence ?? null, created_at: item.createdAt }
  if ('frequency' in item) return { ...common, type: item.type, amount_minor: item.amountMinor, currency: item.currency, category_id: item.categoryId, merchant: item.merchant, note: item.note, frequency: item.frequency, start_date: item.startDate, next_due_date: item.nextDueDate, end_date: item.endDate ?? null, paused: item.paused }
  if ('limitMinor' in item) return { ...common, category_id: item.categoryId, month: item.month, limit_minor: item.limitMinor }
  return { ...common, name: item.name, icon: item.icon, color: item.color, type: item.type, archived: item.archived }
}

function categoryFrom(row: Record<string, unknown>): Category { return { id: String(row.id), ownerId: String(row.user_id), name: String(row.name), icon: String(row.icon), color: String(row.color), type: row.type as Category['type'], archived: Boolean(row.archived), updatedAt: String(row.updated_at), deletedAt: row.deleted_at ? String(row.deleted_at) : undefined } }
function transactionFrom(row: Record<string, unknown>): Transaction { return { id: String(row.id), ownerId: String(row.user_id), type: row.type as Transaction['type'], amountMinor: Number(row.amount_minor), currency: String(row.currency), categoryId: String(row.category_id), merchant: String(row.merchant), note: String(row.note ?? ''), occurredAt: String(row.occurred_at), recurrenceId: row.recurrence_id ? String(row.recurrence_id) : undefined, recurrenceOccurrence: row.recurrence_occurrence ? String(row.recurrence_occurrence) : undefined, createdAt: String(row.created_at), updatedAt: String(row.updated_at), deletedAt: row.deleted_at ? String(row.deleted_at) : undefined } }
function budgetFrom(row: Record<string, unknown>): CategoryBudget { return { id: String(row.id), ownerId: String(row.user_id), categoryId: String(row.category_id), month: String(row.month), limitMinor: Number(row.limit_minor), updatedAt: String(row.updated_at), deletedAt: row.deleted_at ? String(row.deleted_at) : undefined } }
function recurringFrom(row: Record<string, unknown>): RecurringRule { return { id: String(row.id), ownerId: String(row.user_id), type: row.type as RecurringRule['type'], amountMinor: Number(row.amount_minor), currency: String(row.currency), categoryId: String(row.category_id), merchant: String(row.merchant), note: String(row.note ?? ''), frequency: row.frequency as RecurringRule['frequency'], startDate: String(row.start_date), nextDueDate: String(row.next_due_date), endDate: row.end_date ? String(row.end_date) : undefined, paused: Boolean(row.paused), updatedAt: String(row.updated_at), deletedAt: row.deleted_at ? String(row.deleted_at) : undefined } }

async function mergeTable<T extends { id: string; updatedAt: string; ownerId?: string }>(tableName: string, localItems: T[], fromRemote: (row: Record<string, unknown>) => T, put: (items: T[]) => Promise<unknown>, userId: string) {
  if (!supabase) return
  const { data, error } = await supabase.from(tableName).select('*')
  if (error) throw error
  const remoteItems = (data as Record<string, unknown>[]).map(fromRemote)
  const merged = new Map<string, T>()
  for (const item of [...remoteItems, ...localItems]) {
    const owned = { ...item, ownerId: userId }
    const existing = merged.get(item.id)
    merged.set(item.id, existing ? pickLatest(existing, owned) : owned)
  }
  const values = [...merged.values()]
  if (values.length) {
    const { error: uploadError } = await supabase.from(tableName).upsert(values.map((item) => snake(item as unknown as Category | CategoryBudget | RecurringRule | Transaction, userId)))
    if (uploadError) throw uploadError
    await put(values)
  }
}

export async function syncAll(user: User) {
  if (!supabase) throw new Error('Cloud sync is not configured.')
  if (!navigator.onLine) throw new Error('You are offline.')
  const localSettings = await db.settings.get('profile')
  const { data: profileData, error: profileError } = await supabase.from('profiles').select('*').maybeSingle()
  if (profileError) throw profileError
  const remoteSettings: AppSettings | undefined = profileData ? { id: 'profile', ownerId: user.id, currency: String(profileData.currency), monthlyLimitMinor: Number(profileData.monthly_limit_minor), onboardingComplete: true, theme: profileData.theme as AppSettings['theme'], recentCategoryIds: [], updatedAt: String(profileData.updated_at), deletedAt: profileData.deleted_at ? String(profileData.deleted_at) : undefined } : undefined
  if (localSettings) {
    const settings = remoteSettings ? pickLatest({ ...localSettings, ownerId: user.id }, remoteSettings) : { ...localSettings, ownerId: user.id }
    const { error } = await supabase.from('profiles').upsert({ id: user.id, currency: settings.currency, monthly_limit_minor: settings.monthlyLimitMinor, theme: settings.theme, updated_at: settings.updatedAt, deleted_at: settings.deletedAt ?? null })
    if (error) throw error
    await db.settings.put(settings)
  }
  await mergeTable('categories', await db.categories.toArray(), categoryFrom, (items) => db.categories.bulkPut(items), user.id)
  await mergeTable('category_budgets', await db.budgets.toArray(), budgetFrom, (items) => db.budgets.bulkPut(items), user.id)
  await mergeTable('recurring_rules', await db.recurring.toArray(), recurringFrom, (items) => db.recurring.bulkPut(items), user.id)
  await mergeTable('transactions', await db.transactions.toArray(), transactionFrom, (items) => db.transactions.bulkPut(items), user.id)
}
