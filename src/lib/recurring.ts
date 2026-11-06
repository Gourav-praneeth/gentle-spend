import type { RecurrenceFrequency } from './types'

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/

interface CalendarParts {
  year: number
  month: number
  day: number
}

function parseDateOnly(value: string): CalendarParts {
  const match = DATE_ONLY.exec(value)
  if (!match) throw new Error(`Invalid calendar date: ${value}`)
  const parts = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day))
  if (date.getUTCFullYear() !== parts.year || date.getUTCMonth() !== parts.month - 1 || date.getUTCDate() !== parts.day) {
    throw new Error(`Invalid calendar date: ${value}`)
  }
  return parts
}

function formatDate({ year, month, day }: CalendarParts): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function calendarDate(date = new Date(), timeZone?: string): string {
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
  const parts = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function advanceRecurringDate(date: string, frequency: RecurrenceFrequency, anchorDate = date): string {
  const current = parseDateOnly(date)
  const anchor = parseDateOnly(anchorDate)
  if (frequency === 'weekly') {
    const next = new Date(Date.UTC(current.year, current.month - 1, current.day + 7))
    return formatDate({ year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate() })
  }
  if (frequency === 'monthly') {
    const target = new Date(Date.UTC(current.year, current.month, 1))
    const year = target.getUTCFullYear()
    const month = target.getUTCMonth() + 1
    return formatDate({ year, month, day: Math.min(anchor.day, daysInMonth(year, month)) })
  }
  const year = current.year + 1
  return formatDate({ year, month: anchor.month, day: Math.min(anchor.day, daysInMonth(year, anchor.month)) })
}

export function dueDates(startDate: string, frequency: RecurrenceFrequency, throughDate: string, endDate?: string, anchorDate = startDate): string[] {
  parseDateOnly(throughDate)
  if (endDate) parseDateOnly(endDate)
  const dates: string[] = []
  let current = startDate
  while (current <= throughDate && (!endDate || current <= endDate)) {
    dates.push(current)
    current = advanceRecurringDate(current, frequency, anchorDate)
  }
  return dates
}

export async function recurringOccurrenceId(ruleId: string, date: string): Promise<string> {
  parseDateOnly(date)
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${ruleId}:${date}`))).slice(0, 16)
  digest[6] = (digest[6] & 0x0f) | 0x50
  digest[8] = (digest[8] & 0x3f) | 0x80
  const hex = [...digest].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
