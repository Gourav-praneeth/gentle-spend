import { addMonths, addWeeks, addYears, formatISO, parseISO } from 'date-fns'
import type { RecurrenceFrequency } from './types'

export function advanceRecurringDate(date: string, frequency: RecurrenceFrequency): string {
  const parsed = parseISO(date)
  const next = frequency === 'weekly' ? addWeeks(parsed, 1) : frequency === 'monthly' ? addMonths(parsed, 1) : addYears(parsed, 1)
  return formatISO(next, { representation: 'date' })
}

export function dueDates(startDate: string, frequency: RecurrenceFrequency, throughDate: string, endDate?: string): string[] {
  const dates: string[] = []
  let current = startDate
  while (current <= throughDate && (!endDate || current <= endDate)) {
    dates.push(current)
    current = advanceRecurringDate(current, frequency)
  }
  return dates
}
