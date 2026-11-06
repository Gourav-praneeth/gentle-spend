import { advanceRecurringDate, calendarDate, dueDates, recurringOccurrenceId } from './recurring'

describe('recurring dates', () => {
  it('advances supported frequencies', () => {
    expect(advanceRecurringDate('2026-10-16', 'weekly')).toBe('2026-10-23')
    expect(advanceRecurringDate('2026-10-16', 'monthly')).toBe('2026-11-16')
    expect(advanceRecurringDate('2026-10-16', 'yearly')).toBe('2027-10-16')
  })
  it('generates only due dates and respects an end date', () => {
    expect(dueDates('2026-01-01', 'monthly', '2026-04-20', '2026-03-15')).toEqual(['2026-01-01', '2026-02-01', '2026-03-01'])
  })

  it('keeps the original month-end anchor after shorter months', () => {
    expect(dueDates('2026-01-31', 'monthly', '2026-04-30', undefined, '2026-01-31')).toEqual([
      '2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30',
    ])
    expect(advanceRecurringDate('2026-02-28', 'monthly', '2026-01-31')).toBe('2026-03-31')
  })

  it('returns leap-day schedules to February 29 when available', () => {
    expect(dueDates('2024-02-29', 'yearly', '2028-03-01', undefined, '2024-02-29')).toEqual([
      '2024-02-29', '2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29',
    ])
  })

  it('uses the user calendar day instead of the UTC day', () => {
    const instant = new Date('2026-11-06T07:30:00.000Z')
    expect(calendarDate(instant, 'America/Los_Angeles')).toBe('2026-11-05')
    expect(calendarDate(instant, 'Asia/Tokyo')).toBe('2026-11-06')
  })

  it('creates stable UUIDs for the same occurrence on every device', async () => {
    const first = await recurringOccurrenceId('rule-one', '2026-11-05')
    expect(await recurringOccurrenceId('rule-one', '2026-11-05')).toBe(first)
    expect(await recurringOccurrenceId('rule-one', '2026-12-05')).not.toBe(first)
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })

  it('rejects invalid calendar dates', () => {
    expect(() => advanceRecurringDate('2026-02-30', 'monthly')).toThrow('Invalid calendar date')
  })
})
