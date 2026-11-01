import { Download, TrendingDown, TrendingUp } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { subMonths } from 'date-fns'
import { downloadCsv, transactionsToCsv } from '../lib/csv'
import { formatMoney } from '../lib/money'
import type { AppSettings, Category, Transaction } from '../lib/types'

export function InsightsPage({ settings, categories, transactions }: { settings: AppSettings; categories: Category[]; transactions: Transaction[] }) {
  const now = new Date()
  const chart = Array.from({ length: 6 }, (_, reverseIndex) => {
    const date = subMonths(now, 5 - reverseIndex), key = date.toISOString().slice(0, 7)
    const monthly = transactions.filter((item) => item.occurredAt.startsWith(key))
    return { month: new Intl.DateTimeFormat(undefined, { month: 'short' }).format(date), spent: monthly.filter((item) => item.type === 'expense').reduce((sum, item) => sum + item.amountMinor, 0) / 100, income: monthly.filter((item) => item.type === 'income').reduce((sum, item) => sum + item.amountMinor, 0) / 100 }
  })
  const monthKey = now.toISOString().slice(0, 7)
  const monthExpenses = transactions.filter((item) => item.type === 'expense' && item.occurredAt.startsWith(monthKey))
  const total = monthExpenses.reduce((sum, item) => sum + item.amountMinor, 0)
  const breakdown = categories.filter((item) => item.type === 'expense').map((category) => ({ category, amount: monthExpenses.filter((item) => item.categoryId === category.id).reduce((sum, item) => sum + item.amountMinor, 0) })).filter((item) => item.amount > 0).sort((a, b) => b.amount - a.amount)
  const previous = chart.at(-2)?.spent ?? 0, current = chart.at(-1)?.spent ?? 0, delta = previous ? Math.round((current - previous) / previous * 100) : 0
  const chartDescription = chart.map((item) => `${item.month}: income ${formatMoney(item.income * 100, settings.currency)}, spent ${formatMoney(item.spent * 100, settings.currency)}`).join('. ')
  function exportData() { downloadCsv(transactionsToCsv(transactions, categories), `gentle-spend-${new Date().toISOString().slice(0, 10)}.csv`) }
  return <><header className="page-header"><div><p className="eyebrow">Patterns, not pressure</p><h1>Insights</h1></div><button className="button secondary" onClick={exportData} type="button"><Download aria-hidden="true" size={17} /> Export CSV</button></header><section className="insight-grid"><article className="chart-card"><div className="section-heading"><div><p className="eyebrow">Six-month view</p><h2>Cash flow</h2></div><span className={delta <= 0 ? 'trend good' : 'trend'}>{delta <= 0 ? <TrendingDown aria-hidden="true" size={15} /> : <TrendingUp aria-hidden="true" size={15} />}{Math.abs(delta)}% vs last month</span></div><div aria-label={`Six month income and expense chart. ${chartDescription}`} className="chart-wrap" role="img"><ResponsiveContainer width="100%" height="100%"><BarChart data={chart}><CartesianGrid stroke="#e8e6df" vertical={false} /><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#6c766f', fontSize: 12 }} /><YAxis hide /><Tooltip formatter={(value) => formatMoney(Number(value) * 100, settings.currency)} cursor={{ fill: '#f3f1eb' }} contentStyle={{ border: '1px solid #e5e3dc', borderRadius: 12 }} /><Bar dataKey="income" name="Income" fill="#83ad92" radius={[5, 5, 0, 0]} /><Bar dataKey="spent" name="Spent" fill="#e3a85d" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></div></article><article className="breakdown-card"><p className="eyebrow">This month</p><h2>Where it went</h2>{breakdown.length ? <div className="breakdown-list">{breakdown.map(({ category, amount }) => <div key={category.id}><div><span><i aria-hidden="true" style={{ background: category.color }} />{category.name}</span><strong>{formatMoney(amount, settings.currency)}</strong></div><div aria-hidden="true" className="breakdown-track"><i style={{ width: `${total ? amount / total * 100 : 0}%`, background: category.color }} /></div></div>)}</div> : <div className="empty-inline"><p>No spending to show yet.</p><span>Your categories will appear here.</span></div>}</article></section><section className="data-note"><Download aria-hidden="true" size={18} /><div><strong>Your data stays yours.</strong><span>CSV export includes every transaction in a format that opens in spreadsheet apps.</span></div><button className="text-button" onClick={exportData} type="button">Download a copy</button></section></>
}
