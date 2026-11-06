import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { InsightsPage } from './InsightsPage'
import type { AppSettings, Category, Transaction } from '../lib/types'

const settings: AppSettings = { id: 'profile', currency: 'USD', monthlyLimitMinor: 300000, onboardingComplete: true, theme: 'system', accentColor: '#255F4B', recentCategoryIds: [], updatedAt: '' }
const category: Category = { id: 'food', name: 'Food', icon: 'Utensils', color: '#72976f', type: 'expense', archived: false, updatedAt: '' }

function transaction(id: string, type: Transaction['type'], amountMinor: number, date: string): Transaction {
  return { id, type, amountMinor, currency: 'USD', categoryId: category.id, merchant: id, note: '', occurredAt: `${date}T12:00:00.000Z`, createdAt: '', updatedAt: '' }
}

describe('InsightsPage', () => {
  const transactions = [
    transaction('Earlier expense', 'expense', 4000, '2026-08-15'),
    transaction('October expense', 'expense', 2500, '2026-10-20'),
    transaction('November expense', 'expense', 1500, '2026-11-02'),
    transaction('November income', 'income', 5000, '2026-11-03'),
  ]

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:csv')
    URL.revokeObjectURL = vi.fn()
  })

  it('updates every insight block when the reporting period changes', async () => {
    const user = userEvent.setup()
    render(<InsightsPage categories={[category]} now={new Date('2026-11-05T20:00:00.000Z')} settings={settings} transactions={transactions} />)

    expect(screen.getByLabelText('Selected period totals')).toHaveTextContent('$80.00')
    await user.selectOptions(screen.getByLabelText('Insight reporting period'), 'this-month')
    expect(screen.getByLabelText('Selected period totals')).toHaveTextContent('$15.00')
    expect(screen.getByLabelText('Selected period totals')).toHaveTextContent('$50.00')
    expect(screen.getByRole('img', { name: /income and spending chart/i })).toHaveAccessibleName(/Nov 1, 2026 – Nov 5, 2026/)
    expect(screen.getByText('1 expense entry')).toBeInTheDocument()
    expect(screen.getByText(/2 transactions from Nov 1, 2026/)).toBeInTheDocument()
  })

  it('supports custom dates and exports only the visible range', async () => {
    const user = userEvent.setup()
    let filename = ''
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { filename = this.download })
    render(<InsightsPage categories={[category]} now={new Date('2026-11-05T20:00:00.000Z')} settings={settings} transactions={transactions} />)

    await user.selectOptions(screen.getByLabelText('Insight reporting period'), 'custom')
    await user.clear(screen.getByLabelText('Insight start date'))
    await user.type(screen.getByLabelText('Insight start date'), '2026-10-01')
    await user.clear(screen.getByLabelText('Insight end date'))
    await user.type(screen.getByLabelText('Insight end date'), '2026-10-31')
    expect(screen.getByLabelText('Selected period totals')).toHaveTextContent('$25.00')

    await user.click(screen.getByRole('button', { name: 'Export range' }))
    expect(filename).toBe('gentle-spend-2026-10-01-to-2026-10-31.csv')
  })
})
