import { buildCashFlowSeries, formatRangeLabel, percentageChange, previousDateRange, resolveInsightsRange, transactionTotals, transactionsInRange } from './insights'
import type { Transaction } from './types'

function transaction(id: string, type: Transaction['type'], amountMinor: number, date: string): Transaction {
  return { id, type, amountMinor, currency: 'USD', categoryId: 'category', merchant: id, note: '', occurredAt: `${date}T12:00:00.000Z`, createdAt: '', updatedAt: '' }
}

describe('insight reporting ranges', () => {
  const items = [
    transaction('october', 'expense', 2500, '2026-10-31'),
    transaction('november expense', 'expense', 1500, '2026-11-02'),
    transaction('november income', 'income', 5000, '2026-11-03'),
  ]

  it('resolves calendar presets and equal-length comparison periods', () => {
    const range = resolveInsightsRange('3-months', new Date('2026-11-05T20:00:00.000Z'))
    expect(range).toEqual({ start: '2026-09-01', end: '2026-11-05' })
    expect(previousDateRange({ start: '2026-11-01', end: '2026-11-05' })).toEqual({ start: '2026-10-27', end: '2026-10-31' })
  })

  it('validates custom ranges', () => {
    expect(resolveInsightsRange('custom', new Date(), { start: '2026-10-01', end: '2026-10-31' })).toEqual({ start: '2026-10-01', end: '2026-10-31' })
    expect(() => resolveInsightsRange('custom', new Date(), { start: '2026-11-02', end: '2026-11-01' })).toThrow('start date')
  })

  it('filters inclusively and calculates totals from the selected rows', () => {
    const selected = transactionsInRange(items, { start: '2026-11-01', end: '2026-11-05' })
    expect(selected.map((item) => item.id)).toEqual(['november expense', 'november income'])
    expect(transactionTotals(selected)).toEqual({ spentMinor: 1500, incomeMinor: 5000, netMinor: 3500 })
  })

  it('builds weekly points for short ranges and monthly points for longer ranges', () => {
    expect(buildCashFlowSeries(items, { start: '2026-11-01', end: '2026-11-15' }, 'en-US')).toEqual([
      { key: '2026-11-01', label: 'Nov 1–7', incomeMinor: 5000, spentMinor: 1500 },
      { key: '2026-11-08', label: 'Nov 8–14', incomeMinor: 0, spentMinor: 0 },
      { key: '2026-11-15', label: 'Nov 15', incomeMinor: 0, spentMinor: 0 },
    ])
    expect(buildCashFlowSeries(items, { start: '2026-10-01', end: '2026-11-05' }, 'en-US').map((point) => point.label)).toEqual(['Oct', 'Nov'])
  })

  it('handles comparison percentages without inventing growth from zero', () => {
    expect(percentageChange(75, 100)).toBe(-25)
    expect(percentageChange(100, 0)).toBeNull()
    expect(percentageChange(0, 0)).toBe(0)
    expect(formatRangeLabel({ start: '2026-11-01', end: '2026-11-05' }, 'en-US')).toBe('Nov 1, 2026 – Nov 5, 2026')
  })
})
