import { transactionsToCsv } from './csv'
import type { Category, Transaction } from './types'

describe('CSV export', () => {
  it('includes portable fields and safely escapes user text', () => {
    const category = { id: 'cat', name: 'Food, drinks', icon: '', color: '', type: 'expense', archived: false, updatedAt: '' } satisfies Category
    const transaction = { id: 'tx', type: 'expense', amountMinor: 1050, currency: 'USD', categoryId: 'cat', merchant: 'Cafe "One"', note: 'tea, cake', occurredAt: '2026-10-16T12:00:00.000Z', createdAt: '', updatedAt: '' } satisfies Transaction
    const csv = transactionsToCsv([transaction], [category])
    expect(csv).toContain('10.50')
    expect(csv).toContain('"Food, drinks"')
    expect(csv).toContain('"Cafe ""One"""')
  })
})
