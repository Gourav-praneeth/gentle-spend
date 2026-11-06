import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { downloadCsv, transactionsToCsv } from '../lib/csv'
import { buildCashFlowSeries, formatRangeLabel, percentageChange, previousDateRange, resolveInsightsRange, transactionTotals, transactionsInRange, type DateRange, type InsightsPreset } from '../lib/insights'
import { formatMoney } from '../lib/money'
import { calendarDate } from '../lib/recurring'
import type { AppSettings, Category, Transaction } from '../lib/types'

const rangeOptions: { value: InsightsPreset; label: string }[] = [
  { value: 'this-month', label: 'This month' },
  { value: '3-months', label: 'Last 3 months' },
  { value: '6-months', label: 'Last 6 months' },
  { value: '12-months', label: 'Last 12 months' },
  { value: 'custom', label: 'Custom dates' },
]

function comparisonCopy(current: number, previous: number, subject: string, lowerIsBetter = false) {
  const change = percentageChange(current, previous)
  if (change === null) return { text: `New ${subject} vs previous period`, tone: 'neutral' }
  if (change === 0) return { text: `No change vs previous period`, tone: 'neutral' }
  const improved = lowerIsBetter ? change < 0 : change > 0
  return { text: `${Math.abs(change)}% ${change > 0 ? 'more' : 'less'} vs previous period`, tone: improved ? 'good' : 'bad' }
}

function compactMoney(value: number, currency: string) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(value / 100)
}

export function InsightsPage({ settings, categories, transactions, now = new Date() }: { settings: AppSettings; categories: Category[]; transactions: Transaction[]; now?: Date }) {
  const today = calendarDate(now)
  const [preset, setPreset] = useState<InsightsPreset>('6-months')
  const [customRange, setCustomRange] = useState<DateRange>({ start: `${today.slice(0, 7)}-01`, end: today })
  const rangeResult = useMemo(() => {
    try { return { range: resolveInsightsRange(preset, now, customRange), error: '' } }
    catch (error) { return { range: undefined, error: error instanceof Error ? error.message : 'Choose a valid date range.' } }
  }, [customRange, now, preset])
  const range = rangeResult.range
  const selected = useMemo(() => range ? transactionsInRange(transactions, range) : [], [range, transactions])
  const previousRange = range ? previousDateRange(range) : undefined
  const previous = useMemo(() => previousRange ? transactionsInRange(transactions, previousRange) : [], [previousRange, transactions])
  const totals = transactionTotals(selected)
  const previousTotals = transactionTotals(previous)
  const chart = useMemo(() => range ? buildCashFlowSeries(selected, range) : [], [range, selected])
  const breakdown = categories
    .filter((item) => item.type === 'expense')
    .map((category) => ({ category, amount: selected.filter((item) => item.type === 'expense' && item.categoryId === category.id).reduce((sum, item) => sum + item.amountMinor, 0) }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount)
  const spendingComparison = comparisonCopy(totals.spentMinor, previousTotals.spentMinor, 'spending', true)
  const incomeComparison = comparisonCopy(totals.incomeMinor, previousTotals.incomeMinor, 'income')
  const netDifference = totals.netMinor - previousTotals.netMinor
  const netComparison = { text: netDifference === 0 ? 'No change vs previous period' : `${formatMoney(Math.abs(netDifference), settings.currency)} ${netDifference > 0 ? 'higher' : 'lower'} than previous period`, tone: netDifference === 0 ? 'neutral' : netDifference > 0 ? 'good' : 'bad' }
  const rangeLabel = range ? formatRangeLabel(range) : 'Custom range'
  const chartDescription = chart.map((item) => `${item.label}: income ${formatMoney(item.incomeMinor, settings.currency)}, spent ${formatMoney(item.spentMinor, settings.currency)}`).join('. ')

  function exportData() {
    if (!range) return
    downloadCsv(transactionsToCsv(selected, categories), `gentle-spend-${range.start}-to-${range.end}.csv`)
  }

  return <>
    <header className="page-header insights-header">
      <div><h1>Insights</h1><p className="page-subtitle">{rangeLabel} · compared with the equal period before it</p></div>
      <button className="button secondary" disabled={!range} onClick={exportData} type="button"><Download aria-hidden="true" size={17} /> Export range</button>
    </header>

    <section aria-label="Reporting controls" className="insights-range">
      <label>Reporting period<select aria-label="Insight reporting period" value={preset} onChange={(event) => setPreset(event.target.value as InsightsPreset)}>{rangeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
      {preset === 'custom' && <div className="insights-custom-dates"><label>From<input aria-label="Insight start date" max={customRange.end} type="date" value={customRange.start} onChange={(event) => setCustomRange({ ...customRange, start: event.target.value })} /></label><label>To<input aria-label="Insight end date" min={customRange.start} type="date" value={customRange.end} onChange={(event) => setCustomRange({ ...customRange, end: event.target.value })} /></label></div>}
      {rangeResult.error && <p className="form-error" role="alert">{rangeResult.error}</p>}
    </section>

    <section aria-label="Selected period totals" className="insight-summary">
      <article><span>Spent</span><strong>{formatMoney(totals.spentMinor, settings.currency)}</strong><small className={`comparison ${spendingComparison.tone}`}>{spendingComparison.text}</small></article>
      <article><span>Income</span><strong>{formatMoney(totals.incomeMinor, settings.currency)}</strong><small className={`comparison ${incomeComparison.tone}`}>{incomeComparison.text}</small></article>
      <article><span>Net cash flow</span><strong className={totals.netMinor < 0 ? 'negative-text' : ''}>{formatMoney(totals.netMinor, settings.currency)}</strong><small className={`comparison ${netComparison.tone}`}>{netComparison.text}</small></article>
    </section>

    <section className="insight-grid">
      <article className="chart-card">
        <div className="section-heading"><div><h2>Cash flow</h2><p>{chart.length > 1 ? `${chart.length} reporting intervals` : 'Selected period'}</p></div><div aria-label="Chart legend" className="chart-legend"><span><i className="income" />Income</span><span><i className="expense" />Spent</span></div></div>
        <div aria-label={`Income and spending chart for ${rangeLabel}. ${chartDescription || 'No transactions in this period.'}`} className="chart-wrap" role="img"><ResponsiveContainer height="100%" width="100%"><BarChart data={chart} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}><CartesianGrid stroke="var(--line)" vertical={false} /><XAxis axisLine={false} dataKey="label" minTickGap={18} tick={{ fill: 'var(--muted)', fontSize: 12 }} tickLine={false} /><YAxis axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} tickFormatter={(value) => compactMoney(Number(value), settings.currency)} tickLine={false} width={58} /><Tooltip contentStyle={{ background: 'var(--surface-raised)', border: '1px solid var(--line)', borderRadius: 8, color: 'var(--ink)' }} cursor={{ fill: 'var(--accent-soft)', opacity: .45 }} formatter={(value) => formatMoney(Number(value), settings.currency)} /><Bar dataKey="incomeMinor" fill="var(--income-chart)" name="Income" radius={[3, 3, 0, 0]} /><Bar dataKey="spentMinor" fill="var(--expense-chart)" name="Spent" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div>
      </article>

      <article className="breakdown-card">
        <div className="section-heading"><div><h2>Where it went</h2><p>{selected.filter((item) => item.type === 'expense').length} expense {selected.filter((item) => item.type === 'expense').length === 1 ? 'entry' : 'entries'}</p></div></div>
        {breakdown.length ? <div className="breakdown-list">{breakdown.map(({ category, amount }) => <div key={category.id}><div><span><i aria-hidden="true" style={{ background: category.color }} />{category.name}</span><strong>{formatMoney(amount, settings.currency)}</strong></div><div aria-hidden="true" className="breakdown-track"><i style={{ width: `${totals.spentMinor ? amount / totals.spentMinor * 100 : 0}%`, background: category.color }} /></div></div>)}</div> : <div className="empty-inline"><p>No spending in this period.</p><span>Try another range or add an expense.</span></div>}
      </article>
    </section>

    <section className="data-note"><div><strong>Export this view</strong><span>{selected.length} {selected.length === 1 ? 'transaction' : 'transactions'} from {rangeLabel}. The Export range button downloads only this reporting period.</span></div></section>
  </>
}
