import type { Session, User } from '@supabase/supabase-js'
import * as Dialog from '@radix-ui/react-dialog'
import {
  ArrowLeft,
  Banknote,
  ChevronRight,
  Download,
  LogOut,
  Palette,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tags,
  Trash2,
  WalletCards,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { downloadCsv, transactionsToCsv } from '../lib/csv'
import { getInstallState, subscribeToInstallState } from '../lib/install'
import { calendarDate } from '../lib/recurring'
import { currencyDetails, isSupportedCurrency, supportedCurrencies, type SupportedCurrency } from '../lib/currency'
import { formatMoney } from '../lib/money'
import { changeCurrency } from '../lib/repository'
import { clearCloudData, clearLocalData } from '../lib/reset'
import { runWorkspaceReset } from '../lib/workspace-sync'
import { buildAuthRedirectUrl, isCloudConfigured, supabase } from '../lib/supabase'
import { syncAll, type SyncStatus } from '../lib/sync'
import type { AppSettings, Category, Transaction } from '../lib/types'
import { AppearanceSettings } from './AppearanceSettings'
import { CategoryManager } from './CategoryManager'
import { InstallSettings } from './InstallSettings'

type SettingsView = 'overview' | 'account' | 'currency' | 'appearance' | 'categories' | 'device' | 'data'

interface SettingsPageProps {
  settings: AppSettings
  categories: Category[]
  transactions: Transaction[]
  onChanged: () => Promise<void>
  onOpenBudgets: () => void
}

const viewTitles: Record<Exclude<SettingsView, 'overview'>, { title: string; description: string }> = {
  account: { title: 'Account & sync', description: 'Your Google identity and backup status.' },
  currency: { title: 'Currency', description: 'Choose how amounts appear throughout GentleSpend.' },
  appearance: { title: 'Appearance', description: 'Choose how GentleSpend looks on this device.' },
  categories: { title: 'Categories', description: 'Keep quick entry organized around your spending.' },
  device: { title: 'App & device', description: 'Install GentleSpend and reach common entries faster.' },
  data: { title: 'Data & privacy', description: 'Export your records and control where they are kept.' },
}

function metadataValue(user: User | undefined, ...keys: string[]) {
  for (const key of keys) {
    const value = user?.user_metadata?.[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return undefined
}

function syncLabel(status: SyncStatus, signedIn: boolean) {
  if (status === 'failed') return 'Needs attention'
  if (status === 'offline') return 'Offline'
  if (!signedIn) return 'This device only'
  if (status === 'synced') return 'Up to date'
  if (status === 'syncing') return 'Syncing'
  return 'Connected'
}

function SettingsRow({ icon, title, detail, accessory, target, onClick }: { icon: ReactNode; title: string; detail: string; accessory?: ReactNode; target: SettingsView; onClick: () => void }) {
  return <button className="settings-row" data-settings-target={target} onClick={onClick} type="button">
    <span aria-hidden="true" className="settings-row-icon">{icon}</span>
    <span className="settings-row-copy"><strong>{title}</strong><span>{detail}</span></span>
    {accessory && <span className="settings-row-accessory">{accessory}</span>}
    <ChevronRight aria-hidden="true" className="settings-row-chevron" size={18} />
  </button>
}

function DetailHeader({ view, onBack, titleRef }: { view: Exclude<SettingsView, 'overview'>; onBack: () => void; titleRef: RefObject<HTMLHeadingElement | null> }) {
  const copy = viewTitles[view]
  return <header className="settings-detail-header">
    <button aria-label="Back to settings" className="icon-button settings-back" onClick={onBack} type="button"><ArrowLeft aria-hidden="true" /></button>
    <div><h1 ref={titleRef} tabIndex={-1}>{copy.title}</h1><p>{copy.description}</p></div>
  </header>
}

export function SettingsPage({ settings, categories, transactions, onChanged, onOpenBudgets }: SettingsPageProps) {
  const [view, setView] = useState<SettingsView>('overview')
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(!isCloudConfigured)
  const [status, setStatus] = useState<SyncStatus>(navigator.onLine ? 'local' : 'offline')
  const [message, setMessage] = useState('Your data is saved on this device.')
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [installState, setInstallState] = useState(() => getInstallState())
  const [resetOpen, setResetOpen] = useState(false)
  const [resetScope, setResetScope] = useState<'device' | 'everywhere'>('device')
  const [confirmation, setConfirmation] = useState('')
  const [resetting, setResetting] = useState(false)
  const [resetError, setResetError] = useState('')
  const [selectedCurrency, setSelectedCurrency] = useState<SupportedCurrency>(() => isSupportedCurrency(settings.currency) ? settings.currency : 'USD')
  const [currencySaving, setCurrencySaving] = useState(false)
  const [currencyMessage, setCurrencyMessage] = useState('')
  const [currencyError, setCurrencyError] = useState(false)
  const returnTarget = useRef<SettingsView | undefined>(undefined)
  const detailTitleRef = useRef<HTMLHeadingElement>(null)

  const syncUser = useCallback(async (user: NonNullable<Session['user']>) => {
    setStatus('syncing'); setMessage('Syncing your latest changes…')
    try { await syncAll(user); await onChanged(); setStatus('synced'); setMessage(`Synced just now as ${user.email ?? 'your Google account'}.`) }
    catch (error) { setStatus(navigator.onLine ? 'failed' : 'offline'); setMessage(error instanceof Error ? error.message : 'Sync could not finish.') }
  }, [onChanged])

  useEffect(() => {
    if (!supabase) { setAuthReady(true); return }
    void supabase.auth.getSession().then(({ data, error }) => {
      setAuthReady(true)
      if (error) { setStatus('failed'); setMessage(error.message); return }
      setSession(data.session)
      if (data.session?.user) window.setTimeout(() => void syncUser(data.session!.user), 0)
    })
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'INITIAL_SESSION') return
      setAuthReady(true); setSession(next); setAvatarFailed(false)
      if (next?.user) window.setTimeout(() => void syncUser(next.user), 0)
      else { setStatus(navigator.onLine ? 'local' : 'offline'); setMessage('Your data is saved on this device.') }
    })
    return () => data.subscription.unsubscribe()
  }, [syncUser])

  useEffect(() => subscribeToInstallState(() => setInstallState(getInstallState())), [])

  useEffect(() => {
    if (isSupportedCurrency(settings.currency)) setSelectedCurrency(settings.currency)
  }, [settings.currency])

  useEffect(() => {
    if (!session?.user) return
    const retry = () => void syncUser(session.user)
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [session, syncUser])

  useEffect(() => {
    if (view !== 'overview') detailTitleRef.current?.focus({ preventScroll: true })
    else if (returnTarget.current) {
      const target = returnTarget.current
      returnTarget.current = undefined
      window.requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-settings-target="${target}"]`)?.focus({ preventScroll: true }))
    }
  }, [view])

  function openView(next: Exclude<SettingsView, 'overview'>) { returnTarget.current = next; setView(next); window.scrollTo({ top: 0, behavior: 'auto' }) }
  function closeView() { setView('overview'); window.scrollTo({ top: 0, behavior: 'auto' }) }
  async function sync() { if (session?.user) await syncUser(session.user) }
  async function signIn() {
    if (!supabase) return
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: buildAuthRedirectUrl(window.location.origin, import.meta.env.BASE_URL) } })
    if (error) { setStatus('failed'); setMessage(error.message) }
  }
  async function signOut() {
    const { error } = await supabase?.auth.signOut() ?? { error: null }
    if (error) { setStatus('failed'); setMessage(error.message); return }
    setSession(null); setStatus(navigator.onLine ? 'local' : 'offline'); setMessage('Your data is saved on this device.')
  }
  function exportAll() {
    const active = transactions.filter((item) => !item.deletedAt).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.createdAt.localeCompare(a.createdAt))
    downloadCsv(transactionsToCsv(active, categories), `gentle-spend-all-transactions-${calendarDate()}.csv`)
  }
  async function saveCurrency() {
    setCurrencySaving(true); setCurrencyMessage(''); setCurrencyError(false)
    try {
      await changeCurrency(selectedCurrency)
      await onChanged()
      setCurrencyMessage(`${currencyDetails(selectedCurrency)?.name ?? selectedCurrency} is now your app currency.`)
    } catch (error) {
      setCurrencyError(true)
      setCurrencyMessage(error instanceof Error ? error.message : 'Currency could not be updated.')
    } finally { setCurrencySaving(false) }
  }
  async function reset() {
    if (confirmation !== 'DELETE') return
    setResetting(true); setResetError('')
    try {
      await runWorkspaceReset(async () => {
        if (resetScope === 'everywhere') {
          if (!session?.user || !supabase) throw new Error('Sign in before clearing synced data.')
          await clearCloudData(supabase, session.user.id)
        }
        if (supabase) await supabase.auth.signOut()
        await clearLocalData()
      })
      setResetOpen(false); await onChanged()
    } catch (error) { setResetError(error instanceof Error ? error.message : 'Your data could not be cleared.'); setResetting(false) }
  }

  const user = session?.user
  const name = metadataValue(user, 'full_name', 'name') ?? (user ? 'Google account' : 'Private workspace')
  const email = user?.email ?? 'No account required'
  const avatar = metadataValue(user, 'avatar_url', 'picture')
  const initial = (name === 'Google account' ? email : name).charAt(0).toUpperCase() || 'G'
  const signedIn = Boolean(user)
  const statusText = syncLabel(status, signedIn)
  const activeExpenses = categories.filter((item) => item.type === 'expense' && !item.archived).length
  const activeIncome = categories.filter((item) => item.type === 'income' && !item.archived).length
  const moneySummary = `${settings.currency} · ${new Intl.NumberFormat(undefined, { style: 'currency', currency: settings.currency, maximumFractionDigits: 0 }).format(settings.monthlyLimitMinor / 100)} monthly`
  const appearanceSummary = `Light theme · ${settings.accentColor.toUpperCase()}`

  if (view !== 'overview') return <div className="settings-page settings-detail-view">
    <DetailHeader onBack={closeView} titleRef={detailTitleRef} view={view} />
    <div className="settings-detail-body">
      {view === 'account' && <section className="settings-detail-panel account-detail" aria-label="Account and sync details">
        <div className="account-profile">
          <span className="account-avatar">{avatar && !avatarFailed ? <img alt="" onError={() => setAvatarFailed(true)} src={avatar} /> : initial}</span>
          <div><strong>{authReady ? name : 'Checking your account…'}</strong><span>{authReady ? email : 'Please wait'}</span></div>
        </div>
        <div className="account-sync-detail"><div><span className={`sync-badge ${status}`}>{statusText}</span><p aria-live="polite">{message}</p></div>{signedIn && <button className="button secondary" disabled={status === 'syncing'} onClick={() => void sync()} type="button"><RefreshCw aria-hidden="true" className={status === 'syncing' ? 'spin' : ''} size={16} /> Sync now</button>}</div>
        {!isCloudConfigured ? <p className="settings-note">Cloud backup is unavailable in this build. Your records remain on this device.</p>
          : signedIn ? <button className="button ghost account-sign-out" onClick={() => void signOut()} type="button"><LogOut aria-hidden="true" size={16} /> Sign out</button>
            : <button className="button google-button" onClick={() => void signIn()} type="button"><span>G</span> Continue with Google</button>}
      </section>}
      {view === 'currency' && <section className="settings-detail-panel currency-detail" aria-labelledby="currency-options-title">
        <div className="currency-intro"><h2 id="currency-options-title">App currency</h2><p>Choose the currency used for your dashboard, budgets, entries, and reports.</p></div>
        <fieldset className="currency-options"><legend className="sr-only">Choose app currency</legend>{supportedCurrencies.map(({ code, name, symbol }) => <label className={selectedCurrency === code ? 'currency-option selected' : 'currency-option'} key={code}>
          <input checked={selectedCurrency === code} name="app-currency" onChange={() => { setSelectedCurrency(code); setCurrencyMessage(''); setCurrencyError(false) }} type="radio" value={code} />
          <span aria-hidden="true" className="currency-symbol">{symbol}</span>
          <span className="currency-copy"><strong>{name}</strong><span>{code}</span></span>
        </label>)}</fieldset>
        <div className="currency-preview"><span>Monthly plan preview</span><strong>{formatMoney(settings.monthlyLimitMinor, selectedCurrency)}</strong></div>
        <p className="currency-warning">Changing currency does not convert exchange rates. Your existing amounts keep the same numbers and use the new currency symbol.</p>
        <button className="button primary currency-save" disabled={selectedCurrency === settings.currency || currencySaving} onClick={() => void saveCurrency()} type="button">{currencySaving ? 'Applying…' : selectedCurrency === settings.currency ? 'Current currency' : 'Apply currency'}</button>
        {currencyMessage && <p aria-live="polite" className={currencyError ? 'currency-message error' : 'currency-message'}>{currencyMessage}</p>}
      </section>}
      {view === 'appearance' && <AppearanceSettings settings={settings} onChanged={onChanged} />}
      {view === 'categories' && <CategoryManager categories={categories} onChanged={onChanged} />}
      {view === 'device' && <InstallSettings />}
      {view === 'data' && <div className="settings-detail-stack">
        <section className="settings-detail-panel data-panel">
          <div className="data-action"><div><h2>Export your transactions</h2><p>Download all {transactions.length} current {transactions.length === 1 ? 'transaction' : 'transactions'} as a CSV file.</p></div><button className="button secondary" disabled={!transactions.length} onClick={exportAll} type="button"><Download aria-hidden="true" size={17} /> Export all transactions</button></div>
          <dl className="storage-list"><div><dt>On this device</dt><dd>Available offline</dd></div><div><dt>Google backup</dt><dd>{signedIn ? `Connected as ${email}` : 'Not connected'}</dd></div></dl>
        </section>
        <section className="settings-detail-panel danger-zone"><div><h2>Start fresh</h2><p>Clear this workspace and return to onboarding. This cannot be undone.</p></div><button className="button danger-button" onClick={() => { setConfirmation(''); setResetScope('device'); setResetError(''); setResetOpen(true) }} type="button"><Trash2 aria-hidden="true" size={16} /> Start fresh</button></section>
      </div>}
    </div>
    {view === 'data' && <ResetDialog confirmation={confirmation} onConfirmation={setConfirmation} onOpenChange={setResetOpen} onReset={() => void reset()} open={resetOpen} resetError={resetError} resetting={resetting} resetScope={resetScope} session={session} setResetScope={setResetScope} />}
  </div>

  return <div className="settings-page">
    <header className="settings-page-header"><h1>Settings</h1><p>Your account, preferences, and data in one place.</p></header>
    <section className="settings-account-card" aria-label="Account summary">
      <button className="settings-account-main" data-settings-target="account" onClick={() => openView('account')} type="button">
        <span className="account-avatar">{avatar && !avatarFailed ? <img alt="" onError={() => setAvatarFailed(true)} src={avatar} /> : initial}</span>
        <span className="settings-account-copy"><small>Account & sync</small><strong>{authReady ? name : 'Checking your account…'}</strong><span>{authReady ? email : 'Please wait'}</span></span>
        <span className={`sync-badge ${status}`}>{authReady ? statusText : 'Checking'}</span>
        <ChevronRight aria-hidden="true" size={18} />
      </button>
      {authReady && !signedIn && isCloudConfigured && <button className="button google-button account-google" onClick={() => void signIn()} type="button"><span>G</span> Continue with Google</button>}
    </section>
    <section aria-label="Settings sections" className="settings-list">
      <SettingsRow detail={moneySummary} icon={<WalletCards size={19} />} onClick={onOpenBudgets} target="overview" title="Spending plan" />
      <SettingsRow detail={`${currencyDetails(settings.currency)?.name ?? settings.currency} · ${settings.currency}`} icon={<Banknote size={19} />} onClick={() => openView('currency')} target="currency" title="Currency" />
      <SettingsRow accessory={<span className="settings-color-preview" style={{ backgroundColor: settings.accentColor }} />} detail={appearanceSummary} icon={<Palette size={19} />} onClick={() => openView('appearance')} target="appearance" title="Appearance" />
      <SettingsRow detail={`${activeExpenses} expense · ${activeIncome} income`} icon={<Tags size={19} />} onClick={() => openView('categories')} target="categories" title="Categories" />
      <SettingsRow detail={installState.installed ? 'Installed on this device' : 'Install and quick-add shortcuts'} icon={<Smartphone size={19} />} onClick={() => openView('device')} target="device" title="App & device" />
      <SettingsRow detail="Export, storage, and reset" icon={<ShieldCheck size={19} />} onClick={() => openView('data')} target="data" title="Data & privacy" />
    </section>
  </div>
}

interface ResetDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  resetScope: 'device' | 'everywhere'
  setResetScope: (scope: 'device' | 'everywhere') => void
  confirmation: string
  onConfirmation: (value: string) => void
  resetting: boolean
  resetError: string
  session: Session | null
  onReset: () => void
}

function ResetDialog({ open, onOpenChange, resetScope, setResetScope, confirmation, onConfirmation, resetting, resetError, session, onReset }: ResetDialogProps) {
  return <Dialog.Root open={open} onOpenChange={onOpenChange}><Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content compact" aria-describedby="reset-description"><div className="dialog-heading"><Dialog.Title>Delete your GentleSpend data?</Dialog.Title><Dialog.Close className="icon-button" aria-label="Close"><X /></Dialog.Close></div><Dialog.Description id="reset-description">Choose where to clear your data. You will return to the first-time setup.</Dialog.Description><div className="reset-options"><label><input checked={resetScope === 'device'} name="reset-scope" onChange={() => setResetScope('device')} type="radio" /><span><strong>This device</strong><small>Clears local data and signs out. Synced data stays in your account.</small></span></label><label className={!session ? 'disabled' : ''}><input checked={resetScope === 'everywhere'} disabled={!session} name="reset-scope" onChange={() => setResetScope('everywhere')} type="radio" /><span><strong>Everywhere</strong><small>{session ? 'Clears this device and all data synced to your account.' : 'Sign in to clear synced data.'}</small></span></label></div><label>Type <strong>DELETE</strong> to confirm<input autoComplete="off" aria-label="Type DELETE to confirm" value={confirmation} onChange={(event) => onConfirmation(event.target.value)} /></label>{resetError && <p className="form-error" role="alert">{resetError}</p>}<div className="dialog-footer"><Dialog.Close className="button ghost" disabled={resetting} type="button">Cancel</Dialog.Close><button className="button danger-button" disabled={confirmation !== 'DELETE' || resetting} onClick={onReset} type="button">{resetting ? 'Clearing…' : 'Delete data'}</button></div></Dialog.Content></Dialog.Portal></Dialog.Root>
}
