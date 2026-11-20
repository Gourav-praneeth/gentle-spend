import { BarChart3, CreditCard, Home, Plus, Search, Settings, Target, WalletCards } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useAppData } from './context/AppDataContext'
import { Onboarding } from './components/Onboarding'
import { TransactionDialog } from './components/TransactionDialog'
import { TransactionList } from './components/TransactionList'
import { BudgetPage } from './components/BudgetPage'
import { RecurringPanel } from './components/RecurringPanel'
import { QuickTemplates } from './components/QuickTemplates'
import { formatMoney, safeToSpend } from './lib/money'
import { restoreTransaction, softDeleteTransaction } from './lib/repository'
import type { QuickTemplate, Transaction, TransactionType } from './lib/types'
import { emptyTransactionFilters, filterTransactions, hasActiveTransactionFilters, type DatePreset } from './lib/filters'
import { accentCssVariables, deriveAccentTokens } from './lib/accent'
import { clearQuickActionFromUrl, quickActionFromUrl } from './lib/install'

type Page = 'Home' | 'Activity' | 'Budgets' | 'Insights' | 'Settings'
const nav = [{ label: 'Home', icon: Home }, { label: 'Activity', icon: CreditCard }, { label: 'Budgets', icon: Target }, { label: 'Insights', icon: BarChart3 }, { label: 'Settings', icon: Settings }] as const
const InsightsPage = lazy(() => import('./components/InsightsPage').then((module) => ({ default: module.InsightsPage })))
const SettingsPage = lazy(() => import('./components/SettingsPage').then((module) => ({ default: module.SettingsPage })))

export default function App() {
  const { settings, categories, transactions, budgets, recurring, templates, loading, refresh } = useAppData()
  const [page, setPage] = useState<Page>('Home')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [quickType, setQuickType] = useState<TransactionType>('expense')
  const [editing, setEditing] = useState<Transaction>()
  const [template, setTemplate] = useState<QuickTemplate>()
  const [deleted, setDeleted] = useState<Transaction>()
  const [filters, setFilters] = useState(emptyTransactionFilters)
  const mainRef = useRef<HTMLElement>(null)
  const dialogTriggerRef = useRef<HTMLElement | null>(null)
  const previousPage = useRef<Page>(page)
  const month = new Date().toISOString().slice(0, 7)
  const monthTransactions = transactions.filter((item) => item.occurredAt.startsWith(month))
  const spent = monthTransactions.filter((item) => item.type === 'expense').reduce((sum, item) => sum + item.amountMinor, 0)
  const income = monthTransactions.filter((item) => item.type === 'income').reduce((sum, item) => sum + item.amountMinor, 0)
  const filtered = useMemo(() => filterTransactions(transactions, filters), [transactions, filters])
  const filtersActive = hasActiveTransactionFilters(filters)

  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    const apply = () => {
      if (!settings || settings.theme === 'system') delete root.dataset.theme
      else root.dataset.theme = settings.theme
      const mode = settings?.theme === 'dark' || (settings?.theme === 'system' && media?.matches) ? 'dark' : 'light'
      const tokens = deriveAccentTokens(settings?.accentColor, mode)
      for (const [name, value] of Object.entries(accentCssVariables(tokens))) root.style.setProperty(name, value)
      document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', tokens.themeColor)
    }
    apply()
    if (settings?.theme === 'system') media?.addEventListener?.('change', apply)
    return () => media?.removeEventListener?.('change', apply)
  }, [settings])

  useEffect(() => {
    if (!loading && settings?.onboardingComplete && previousPage.current !== page) {
      mainRef.current?.focus({ preventScroll: true })
    }
    previousPage.current = page
  }, [loading, page, settings?.onboardingComplete])

  useEffect(() => {
    if (loading || !settings?.onboardingComplete) return
    const action = quickActionFromUrl(window.location.href)
    if (!action) return
    dialogTriggerRef.current = null
    setEditing(undefined); setTemplate(undefined); setQuickType(action); setDialogOpen(true)
    window.history.replaceState({}, '', clearQuickActionFromUrl(window.location.href))
  }, [loading, settings?.onboardingComplete])

  if (loading) return <div aria-live="polite" className="splash" role="status"><span className="brand-mark"><WalletCards aria-hidden="true" /></span><p>Loading your pocket…</p></div>
  if (!settings?.onboardingComplete) return <Onboarding onComplete={refresh} />
  const remaining = safeToSpend(settings.monthlyLimitMinor, spent)
  function rememberDialogTrigger() { dialogTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null }
  function startAdd() { rememberDialogTrigger(); setEditing(undefined); setTemplate(undefined); setQuickType('expense'); setDialogOpen(true) }
  function startTemplate(next: QuickTemplate) { rememberDialogTrigger(); setEditing(undefined); setTemplate(next); setQuickType(next.type); setDialogOpen(true) }
  async function remove(item: Transaction) { await softDeleteTransaction(item.id); setDeleted(item); await refresh() }
  async function undo() { if (!deleted) return; await restoreTransaction(deleted.id); setDeleted(undefined); await refresh() }
  const edit = (item: Transaction) => { rememberDialogTrigger(); setTemplate(undefined); setEditing(item); setQuickType(item.type); setDialogOpen(true) }

  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <aside className="sidebar"><button className="brand brand-button" onClick={() => setPage('Home')} type="button"><span className="brand-mark"><WalletCards size={22} /></span><span>GentleSpend</span></button><nav aria-label="Main navigation">{nav.map(({ label, icon: Icon }) => <button aria-current={page === label ? 'page' : undefined} className={page === label ? 'nav-item active' : 'nav-item'} key={label} onClick={() => setPage(label)} type="button"><Icon size={20} /><span>{label}</span></button>)}</nav><button className="button primary sidebar-add" onClick={startAdd} type="button"><Plus size={18} /> Add transaction</button><p className="privacy-note">Private by default<br />Your data starts on this device.</p></aside>
    <main aria-label={`${page} page`} className="main-content" id="main-content" ref={mainRef} tabIndex={-1}>
      {page === 'Home' && <><header className="page-header"><div><p className="eyebrow">{new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(new Date())}</p><h1>Your month, at a glance</h1></div><span aria-label="Saved on this device" className="status-pill" role="status"><i aria-hidden="true" /><span>Saved on this device</span></span></header><section className={remaining < 0 ? 'hero-card negative' : 'hero-card'}><div><p>Safe to spend</p><strong>{formatMoney(remaining, settings.currency)}</strong><span>{remaining >= 0 ? 'Available for the rest of this month.' : 'You’re over your plan. A small reset can help.'}</span></div><button onClick={startAdd} type="button"><Plus aria-hidden="true" size={18} /> Add expense</button></section><section className="stat-grid"><article><span>Spent this month</span><strong>{formatMoney(spent, settings.currency)}</strong><small>of {formatMoney(settings.monthlyLimitMinor, settings.currency)}</small></article><article><span>Income</span><strong>{formatMoney(income, settings.currency)}</strong><small>this month</small></article><article><span>Net cash flow</span><strong className={income - spent < 0 ? 'negative-text' : ''}>{formatMoney(income - spent, settings.currency)}</strong><small>income minus spending</small></article></section><QuickTemplates templates={templates} currency={settings.currency} onUse={startTemplate} onChanged={refresh} /><section className="panel"><div className="section-heading"><div><p className="eyebrow">Latest activity</p><h2>Recent transactions</h2></div><button className="text-button" onClick={() => setPage('Activity')} type="button">See all</button></div><TransactionList transactions={transactions.slice(0, 5)} categories={categories} currency={settings.currency} onEdit={edit} onDelete={(item) => void remove(item)} /></section></>}
      {page === 'Activity' && <><header className="page-header"><div><p className="eyebrow">Every entry</p><h1>Activity</h1></div><button className="button primary desktop-action" onClick={startAdd} type="button"><Plus size={18} /> Add transaction</button></header><RecurringPanel rules={recurring} categories={categories} currency={settings.currency} onChanged={refresh} /><div className="filter-bar"><label className="search-box"><Search size={18} /><input aria-label="Search transactions" placeholder="Search merchant or note" value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} /></label><div className="filter-controls"><select aria-label="Filter by type" value={filters.type} onChange={(event) => setFilters({ ...filters, type: event.target.value as typeof filters.type })}><option value="all">All types</option><option value="expense">Expenses</option><option value="income">Income</option></select><select aria-label="Filter by category" value={filters.categoryId} onChange={(event) => setFilters({ ...filters, categoryId: event.target.value })}><option value="all">All categories</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select><select aria-label="Filter by date" value={filters.datePreset} onChange={(event) => setFilters({ ...filters, datePreset: event.target.value as DatePreset })}><option value="all">Any date</option><option value="this-month">This month</option><option value="last-month">Last month</option><option value="custom">Custom range</option></select></div>{filters.datePreset === 'custom' && <div className="custom-date-range"><label>From<input aria-label="Filter from date" type="date" value={filters.dateFrom} onChange={(event) => setFilters({ ...filters, dateFrom: event.target.value })} /></label><label>To<input aria-label="Filter to date" type="date" value={filters.dateTo} onChange={(event) => setFilters({ ...filters, dateTo: event.target.value })} /></label></div>}</div><section className="panel"><div className="activity-summary"><span>{filtered.length} {filtered.length === 1 ? 'transaction' : 'transactions'}</span>{filtersActive && <button className="text-button" onClick={() => setFilters(emptyTransactionFilters)} type="button">Clear filters</button>}</div><TransactionList transactions={filtered} categories={categories} currency={settings.currency} onEdit={edit} onDelete={(item) => void remove(item)} /></section></>}
      {page === 'Budgets' && <BudgetPage settings={settings} categories={categories} budgets={budgets} transactions={transactions} onChanged={refresh} />}
      <Suspense fallback={<div aria-live="polite" className="page-loading" role="status">Opening your view…</div>}>
        {page === 'Insights' && <InsightsPage settings={settings} categories={categories} transactions={transactions} />}
        {page === 'Settings' && <SettingsPage settings={settings} categories={categories} transactions={transactions} onChanged={refresh} onOpenBudgets={() => setPage('Budgets')} />}
      </Suspense>
    </main>
    <button className="fab" aria-label="Add transaction" onClick={startAdd} type="button"><Plus /></button>
    <nav className="mobile-nav" aria-label="Mobile navigation">{nav.map(({ label, icon: Icon }) => <button aria-current={page === label ? 'page' : undefined} className={page === label ? 'active' : ''} key={label} onClick={() => setPage(label)} type="button"><Icon size={20} /><span>{label}</span></button>)}</nav>
    <TransactionDialog open={dialogOpen} onOpenChange={setDialogOpen} categories={categories} currency={settings.currency} initialType={quickType} transaction={editing} template={template} onSaved={refresh} returnFocusRef={dialogTriggerRef} />
    {deleted && <div className="undo-toast"><span aria-live="polite" role="status">Transaction deleted</span><button onClick={() => void undo()} type="button">Undo</button><button aria-label="Dismiss deleted transaction message" onClick={() => setDeleted(undefined)} type="button">×</button></div>}
  </div>
}
