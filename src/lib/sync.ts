import type { User } from '@supabase/supabase-js'
import { db, type PocketPulseDB } from './db'
import { supabase } from './supabase'
import type { AppSettings, Category, CategoryBudget, RecurringRule, Transaction } from './types'
import { normalizeAccentColor } from './accent'
import type { EntityTable } from 'dexie'
import { runWorkspaceSync } from './workspace-sync'

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'failed' | 'offline'
export type SyncTable = 'categories' | 'category_budgets' | 'recurring_rules' | 'transactions'

export interface SyncTransport {
  loadProfile: () => Promise<{ data: Record<string, unknown> | null; error: Error | null }>
  saveProfile: (row: Record<string, unknown>) => Promise<{ error: Error | null }>
  loadRows: (table: SyncTable) => Promise<{ data: Record<string, unknown>[]; error: Error | null }>
  saveRows: (table: SyncTable, rows: Record<string, unknown>[]) => Promise<{ error: Error | null }>
}

export interface SyncOptions {
  online?: boolean
  transport?: SyncTransport
  database?: PocketPulseDB
}

export function pickLatest<T extends { updatedAt: string }>(local: T, remote: T): T {
  return Date.parse(remote.updatedAt) > Date.parse(local.updatedAt) ? remote : local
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

export function createSupabaseTransport(): SyncTransport | undefined {
  const client = supabase
  if (!client) return undefined
  return {
    async loadProfile() {
      const { data, error } = await client.from('profiles').select('*').maybeSingle()
      return { data: data as Record<string, unknown> | null, error }
    },
    async saveProfile(row) {
      const { error } = await client.from('profiles').upsert(row)
      return { error }
    },
    async loadRows(table) {
      const { data, error } = await client.from(table).select('*')
      return { data: (data ?? []) as Record<string, unknown>[], error }
    },
    async saveRows(table, rows) {
      const { error } = await client.from(table).upsert(rows)
      return { error }
    },
  }
}

interface MergeOptions<T> {
  key?: (item: T) => string
  resolve?: (existing: T, incoming: T) => T
}

async function mergeTable<T extends { id: string; updatedAt: string; ownerId?: string }>(transport: SyncTransport, tableName: SyncTable, localItems: T[], fromRemote: (row: Record<string, unknown>) => T, put: (items: T[]) => Promise<unknown>, userId: string, options: MergeOptions<T> = {}) {
  const foreignItem = localItems.find((item) => item.ownerId && item.ownerId !== userId)
  if (foreignItem) throw new Error('This device is linked to another Google account. Sign back into that account before syncing.')
  const { data, error } = await transport.loadRows(tableName)
  if (error) throw error
  const remoteItems = data.map(fromRemote)
  const merged = new Map<string, T>()
  for (const item of [...remoteItems, ...localItems]) {
    const owned = { ...item, ownerId: userId }
    const key = options.key?.(owned) ?? owned.id
    const existing = merged.get(key)
    merged.set(key, existing ? options.resolve?.(existing, owned) ?? pickLatest(existing, owned) : owned)
  }
  const values = [...merged.values()]
  if (values.length) {
    const { error: uploadError } = await transport.saveRows(tableName, values.map((item) => snake(item as unknown as Category | CategoryBudget | RecurringRule | Transaction, userId)))
    if (uploadError) throw uploadError
    const { data: canonicalRows, error: canonicalError } = await transport.loadRows(tableName)
    if (canonicalError) throw canonicalError
    await put(canonicalRows.map(fromRemote).map((item) => ({ ...item, ownerId: userId })))
  }
}

function transactionMergeKey(item: Transaction): string {
  return item.recurrenceOccurrence ? `occurrence:${item.recurrenceOccurrence}` : `id:${item.id}`
}

function resolveTransaction(existing: Transaction, incoming: Transaction): Transaction {
  const latest = pickLatest(existing, incoming)
  if (!existing.recurrenceOccurrence || existing.id === incoming.id) return latest
  return { ...latest, id: existing.id, createdAt: existing.createdAt }
}

async function putCanonicalRows<T extends { id: string; updatedAt: string }>(database: PocketPulseDB, table: EntityTable<T, 'id'>, items: T[]) {
  await database.transaction('rw', table, async () => {
    const current = await table.where('id').anyOf(items.map((item) => item.id)).toArray()
    const byId = new Map(current.map((item) => [item.id, item]))
    await table.bulkPut(items.map((item) => {
      const local = byId.get(item.id)
      return local ? pickLatest(item, local) : item
    }))
  })
}

async function putCanonicalTransactions(database: PocketPulseDB, items: Transaction[]) {
  await database.transaction('rw', database.transactions, async () => {
    const canonical = new Map(items.map((item) => [transactionMergeKey(item), item]))
    const localItems = await database.transactions.toArray()
    const duplicateIds = []
    for (const local of localItems) {
      const key = transactionMergeKey(local)
      const remote = canonical.get(key)
      if (!remote) continue
      canonical.set(key, resolveTransaction(remote, { ...local, ownerId: remote.ownerId }))
      if (remote.id !== local.id) duplicateIds.push(local.id)
    }
    if (duplicateIds.length) await database.transactions.bulkDelete(duplicateIds)
    await database.transactions.bulkPut([...canonical.values()])
  })
}

export function syncAll(user: User, options: SyncOptions = {}) {
  if (options.database && options.database !== db) return syncWorkspace(user, options)
  return runWorkspaceSync(() => syncWorkspace(user, options))
}

async function syncWorkspace(user: User, options: SyncOptions) {
  const transport = options.transport ?? createSupabaseTransport()
  const database = options.database ?? db
  if (!transport) throw new Error('Cloud sync is not configured.')
  if (!(options.online ?? navigator.onLine)) throw new Error('You are offline.')
  const [localSettings, localCategories, localBudgets, localRecurring, localTransactions, localTemplates] = await Promise.all([
    database.settings.get('profile'), database.categories.toArray(), database.budgets.toArray(), database.recurring.toArray(), database.transactions.toArray(), database.templates.toArray(),
  ])
  const localRecords = [localSettings, ...localCategories, ...localBudgets, ...localRecurring, ...localTransactions, ...localTemplates]
  if (localRecords.some((item) => item?.ownerId && item.ownerId !== user.id)) throw new Error('This device is linked to another Google account. Sign back into that account before syncing.')
  const { data: profileData, error: profileError } = await transport.loadProfile()
  if (profileError) throw profileError
  const remoteSettings: AppSettings | undefined = profileData ? { id: 'profile', ownerId: user.id, currency: String(profileData.currency), monthlyLimitMinor: Number(profileData.monthly_limit_minor), onboardingComplete: true, theme: 'light', accentColor: normalizeAccentColor(profileData.accent_color), recentCategoryIds: [], updatedAt: String(profileData.updated_at), deletedAt: profileData.deleted_at ? String(profileData.deleted_at) : undefined } : undefined
  if (localSettings) {
    const settings = { ...(remoteSettings ? pickLatest({ ...localSettings, ownerId: user.id }, remoteSettings) : { ...localSettings, ownerId: user.id }), theme: 'light' as const }
    const { error } = await transport.saveProfile({ id: user.id, currency: settings.currency, monthly_limit_minor: settings.monthlyLimitMinor, theme: 'light', accent_color: normalizeAccentColor(settings.accentColor), updated_at: settings.updatedAt, deleted_at: settings.deletedAt ?? null })
    if (error) throw error
    const { data: canonicalProfile, error: canonicalProfileError } = await transport.loadProfile()
    if (canonicalProfileError) throw canonicalProfileError
    if (!canonicalProfile) throw new Error('Cloud sync could not confirm your profile update.')
    await putCanonicalRows(database, database.settings, [{ id: 'profile', ownerId: user.id, currency: String(canonicalProfile.currency), monthlyLimitMinor: Number(canonicalProfile.monthly_limit_minor), onboardingComplete: true, theme: 'light', accentColor: normalizeAccentColor(canonicalProfile.accent_color), recentCategoryIds: [], updatedAt: String(canonicalProfile.updated_at), deletedAt: canonicalProfile.deleted_at ? String(canonicalProfile.deleted_at) : undefined }])
  } else if (remoteSettings) {
    await putCanonicalRows(database, database.settings, [remoteSettings])
  }
  await mergeTable(transport, 'categories', localCategories, categoryFrom, (items) => putCanonicalRows(database, database.categories, items), user.id)
  await mergeTable(transport, 'category_budgets', localBudgets, budgetFrom, (items) => putCanonicalRows(database, database.budgets, items), user.id)
  await mergeTable(transport, 'recurring_rules', localRecurring, recurringFrom, (items) => putCanonicalRows(database, database.recurring, items), user.id)
  await mergeTable(transport, 'transactions', localTransactions, transactionFrom, (items) => putCanonicalTransactions(database, items), user.id, { key: transactionMergeKey, resolve: resolveTransaction })
  const unownedTemplates = localTemplates.filter((item) => !item.ownerId)
  if (unownedTemplates.length) {
    await database.templates.where('id').anyOf(unownedTemplates.map((item) => item.id)).modify((item) => {
      item.ownerId ??= user.id
    })
  }
}
