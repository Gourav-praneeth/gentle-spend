import { calendarDate } from './recurring'
import type { Transaction } from './types'

export type InsightsPreset = 'this-month' | '3-months' | '6-months' | '12-months' | 'custom'

export interface DateRange {
  start: string
  end: string
}

export interface CashFlowPoint {
  key: string
  label: string
  incomeMinor: number
  spentMinor: number
}

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/

function parseDate(value: string): Date {
  const match = DATE_ONLY.exec(value)
  if (!match) throw new Error(`Invalid insight date: ${value}`)
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  if (date.toISOString().slice(0, 10) !== value) throw new Error(`Invalid insight date: ${value}`)
  return date
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function addDays(value: string, amount: number): string {
  const date = parseDate(value)
  date.setUTCDate(date.getUTCDate() + amount)
  return formatDate(date)
}

function addMonths(value: string, amount: number): string {
  const date = parseDate(value)
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() + amount)
  return formatDate(date)
}

export function daysInRange(range: DateRange): number {
  return Math.floor((parseDate(range.end).getTime() - parseDate(range.start).getTime()) / 86_400_000) + 1
}

export function resolveInsightsRange(preset: InsightsPreset, now = new Date(), custom?: DateRange): DateRange {
  const today = calendarDate(now)
  if (preset === 'custom') {
    if (!custom) throw new Error('Choose a custom date range.')
    parseDate(custom.start); parseDate(custom.end)
    if (custom.start > custom.end) throw new Error('The start date must be before the end date.')
    return custom
  }
  const monthStart = `${today.slice(0, 7)}-01`
  const months = preset === 'this-month' ? 1 : Number.parseInt(preset, 10)
  return { start: addMonths(monthStart, -(months - 1)), end: today }
}

export function previousDateRange(range: DateRange): DateRange {
  const length = daysInRange(range)
  return { start: addDays(range.start, -length), end: addDays(range.start, -1) }
}

export function transactionsInRange(transactions: Transaction[], range: DateRange): Transaction[] {
  return transactions.filter((item) => {
    const date = item.occurredAt.slice(0, 10)
    return date >= range.start && date <= range.end
  })
}

export function transactionTotals(transactions: Transaction[]) {
  const spentMinor = transactions.filter((item) => item.type === 'expense').reduce((sum, item) => sum + item.amountMinor, 0)
  const incomeMinor = transactions.filter((item) => item.type === 'income').reduce((sum, item) => sum + item.amountMinor, 0)
  return { spentMinor, incomeMinor, netMinor: incomeMinor - spentMinor }
}

export function percentageChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null
  return Math.round((current - previous) / Math.abs(previous) * 100)
}

export function buildCashFlowSeries(transactions: Transaction[], range: DateRange, locale?: string): CashFlowPoint[] {
  const formatter = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' })
  const shortRange = daysInRange(range) <= 31
  const points: CashFlowPoint[] = []
  let start = range.start
  while (start <= range.end) {
    const end = shortRange ? [addDays(start, 6), range.end].sort()[0] : [addDays(addMonths(`${start.slice(0, 7)}-01`, 1), -1), range.end].sort()[0]
    const bucket = transactionsInRange(transactions, { start, end })
    const totals = transactionTotals(bucket)
    const startDate = parseDate(start)
    const endDate = parseDate(end)
    const weeklyEnd = startDate.getUTCMonth() === endDate.getUTCMonth() ? String(endDate.getUTCDate()) : `${formatter.format(endDate)} ${endDate.getUTCDate()}`
    const label = shortRange ? `${formatter.format(startDate)} ${startDate.getUTCDate()}${start === end ? '' : `–${weeklyEnd}`}` : formatter.format(startDate)
    points.push({ key: start, label, incomeMinor: totals.incomeMinor, spentMinor: totals.spentMinor })
    start = addDays(end, 1)
  }
  return points
}

export function formatRangeLabel(range: DateRange, locale?: string): string {
  const formatter = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
  return `${formatter.format(parseDate(range.start))} – ${formatter.format(parseDate(range.end))}`
}
