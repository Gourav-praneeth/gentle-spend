import { subMonths } from 'date-fns'
import type { Transaction, TransactionType } from './types'

export type DatePreset = 'all' | 'this-month' | 'last-month' | 'custom'

export interface TransactionFilters {
  search: string
  type: 'all' | TransactionType
  categoryId: string
  datePreset: DatePreset
  dateFrom: string
  dateTo: string
}

export const emptyTransactionFilters: TransactionFilters = { search: '', type: 'all', categoryId: 'all', datePreset: 'all', dateFrom: '', dateTo: '' }

export function filterTransactions(transactions: Transaction[], filters: TransactionFilters, now = new Date()) {
  const query = filters.search.trim().toLowerCase()
  const currentMonth = now.toISOString().slice(0, 7)
  const previousMonth = subMonths(now, 1).toISOString().slice(0, 7)
  return transactions.filter((item) => {
    const occurredDate = item.occurredAt.slice(0, 10)
    const matchesText = !query || `${item.merchant} ${item.note}`.toLowerCase().includes(query)
    const matchesType = filters.type === 'all' || item.type === filters.type
    const matchesCategory = filters.categoryId === 'all' || item.categoryId === filters.categoryId
    const matchesDate = filters.datePreset === 'all'
      || (filters.datePreset === 'this-month' && item.occurredAt.startsWith(currentMonth))
      || (filters.datePreset === 'last-month' && item.occurredAt.startsWith(previousMonth))
      || (filters.datePreset === 'custom' && (!filters.dateFrom || occurredDate >= filters.dateFrom) && (!filters.dateTo || occurredDate <= filters.dateTo))
    return matchesText && matchesType && matchesCategory && matchesDate
  })
}

export function hasActiveTransactionFilters(filters: TransactionFilters) {
  return filters.search.trim() !== '' || filters.type !== 'all' || filters.categoryId !== 'all' || filters.datePreset !== 'all'
}
