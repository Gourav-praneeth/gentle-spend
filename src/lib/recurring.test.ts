import { advanceRecurringDate, dueDates } from './recurring'

describe('recurring dates', () => {
  it('advances supported frequencies', () => {
    expect(advanceRecurringDate('2026-10-16', 'weekly')).toBe('2026-10-23')
    expect(advanceRecurringDate('2026-10-16', 'monthly')).toBe('2026-11-16')
    expect(advanceRecurringDate('2026-10-16', 'yearly')).toBe('2027-10-16')
  })
  it('generates only due dates and respects an end date', () => {
    expect(dueDates('2026-01-01', 'monthly', '2026-04-20', '2026-03-15')).toEqual(['2026-01-01', '2026-02-01', '2026-03-01'])
  })
})
