import Dexie, { type EntityTable } from 'dexie'
import type { AppSettings, Category, CategoryBudget, QuickTemplate, RecurringRule, Transaction } from './types'

export class PocketPulseDB extends Dexie {
  settings!: EntityTable<AppSettings, 'id'>
  categories!: EntityTable<Category, 'id'>
  transactions!: EntityTable<Transaction, 'id'>
  budgets!: EntityTable<CategoryBudget, 'id'>
  recurring!: EntityTable<RecurringRule, 'id'>
  templates!: EntityTable<QuickTemplate, 'id'>

  constructor(name = 'pocket-pulse') {
    super(name)
    this.version(1).stores({
      settings: 'id, updatedAt',
      categories: 'id, type, name, updatedAt, deletedAt',
      transactions: 'id, type, occurredAt, categoryId, updatedAt, deletedAt, recurrenceOccurrence',
      budgets: 'id, month, categoryId, updatedAt, deletedAt',
      recurring: 'id, nextDueDate, paused, updatedAt, deletedAt',
    })
    this.version(2).stores({
      templates: 'id, type, categoryId, updatedAt',
    })
  }
}

export const db = new PocketPulseDB()
