import type { Transaction } from './types'
import { emptyTransactionFilters, filterTransactions, hasActiveTransactionFilters } from './filters'

const transactions: Transaction[] = [
  { id: 'one', type: 'expense', amountMinor: 1200, currency: 'USD', categoryId: 'food', merchant: 'Cedar Cafe', note: 'Lunch', occurredAt: '2026-10-12T12:00:00.000Z', createdAt: '2026-10-12T12:00:00.000Z', updatedAt: '2026-10-12T12:00:00.000Z' },
  { id: 'two', type: 'income', amountMinor: 500000, currency: 'USD', categoryId: 'salary', merchant: 'Paycheck', note: '', occurredAt: '2026-09-30T12:00:00.000Z', createdAt: '2026-09-30T12:00:00.000Z', updatedAt: '2026-09-30T12:00:00.000Z' },
  { id: 'three', type: 'expense', amountMinor: 4500, currency: 'USD', categoryId: 'transport', merchant: 'Fuel stop', note: '', occurredAt: '2026-08-15T12:00:00.000Z', createdAt: '2026-08-15T12:00:00.000Z', updatedAt: '2026-08-15T12:00:00.000Z' },
]

describe('transaction filters', () => {
  const now = new Date('2026-10-27T12:00:00.000Z')

  it('combines search, type, and category filters', () => {
    expect(filterTransactions(transactions, { ...emptyTransactionFilters, search: 'lunch', type: 'expense', categoryId: 'food' }, now).map((item) => item.id)).toEqual(['one'])
  })

  it('supports current and previous month shortcuts', () => {
    expect(filterTransactions(transactions, { ...emptyTransactionFilters, datePreset: 'this-month' }, now).map((item) => item.id)).toEqual(['one'])
    expect(filterTransactions(transactions, { ...emptyTransactionFilters, datePreset: 'last-month' }, now).map((item) => item.id)).toEqual(['two'])
  })

  it('uses inclusive custom date boundaries', () => {
    const result = filterTransactions(transactions, { ...emptyTransactionFilters, datePreset: 'custom', dateFrom: '2026-08-15', dateTo: '2026-09-30' }, now)
    expect(result.map((item) => item.id)).toEqual(['two', 'three'])
  })

  it('reports whether any filter is active', () => {
    expect(hasActiveTransactionFilters(emptyTransactionFilters)).toBe(false)
    expect(hasActiveTransactionFilters({ ...emptyTransactionFilters, categoryId: 'food' })).toBe(true)
  })
})
