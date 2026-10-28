import type { Session } from '@supabase/supabase-js'
import * as Dialog from '@radix-ui/react-dialog'
import { Cloud, CloudOff, LogOut, Moon, RefreshCw, ShieldCheck, Sun, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { updateSettings } from '../lib/repository'
import { buildAuthRedirectUrl, isCloudConfigured, supabase } from '../lib/supabase'
import { syncAll, type SyncStatus } from '../lib/sync'
import { clearCloudData, clearLocalData } from '../lib/reset'
import type { AppSettings, Category } from '../lib/types'
import { CategoryManager } from './CategoryManager'

export function SettingsPage({ settings, categories, onChanged }: { settings: AppSettings; categories: Category[]; onChanged: () => Promise<void> }) {
  const [session, setSession] = useState<Session | null>(null)
  const [status, setStatus] = useState<SyncStatus>(navigator.onLine ? 'local' : 'offline')
  const [message, setMessage] = useState('Your data is saved on this device.')
  const [resetOpen, setResetOpen] = useState(false)
  const [resetScope, setResetScope] = useState<'device' | 'everywhere'>('device')
  const [confirmation, setConfirmation] = useState('')
  const [resetting, setResetting] = useState(false)
  const [resetError, setResetError] = useState('')
  const syncUser = useCallback(async (user: NonNullable<Session['user']>) => {
    setStatus('syncing'); setMessage('Syncing your latest changes…')
    try { await syncAll(user); await onChanged(); setStatus('synced'); setMessage(`Synced just now as ${user.email ?? 'your Google account'}.`) } catch (error) { setStatus(navigator.onLine ? 'failed' : 'offline'); setMessage(error instanceof Error ? error.message : 'Sync could not finish.') }
  }, [onChanged])
  useEffect(() => {
    if (!supabase) return
    void supabase.auth.getSession().then(({ data }) => { setSession(data.session); if (data.session?.user) window.setTimeout(() => void syncUser(data.session!.user), 0) })
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'INITIAL_SESSION') return
      setSession(next)
      if (next?.user) window.setTimeout(() => void syncUser(next.user), 0)
      else { setStatus(navigator.onLine ? 'local' : 'offline'); setMessage('Your data is saved on this device.') }
    })
    return () => data.subscription.unsubscribe()
  }, [syncUser])
  useEffect(() => {
    if (!session?.user) return
    const retry = () => void syncUser(session.user)
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [session, syncUser])
  async function sync() { if (session?.user) await syncUser(session.user) }
  async function signIn() {
    const { error } = await supabase!.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: buildAuthRedirectUrl(window.location.origin, import.meta.env.BASE_URL) },
    })
    if (error) { setStatus('failed'); setMessage(error.message) }
  }
  async function setTheme(theme: AppSettings['theme']) { await updateSettings({ theme }); await onChanged() }
  async function reset() {
    if (confirmation !== 'DELETE') return
    setResetting(true); setResetError('')
    try {
      if (resetScope === 'everywhere') {
        if (!session?.user || !supabase) throw new Error('Sign in before clearing synced data.')
        await clearCloudData(supabase, session.user.id)
      }
      if (session && supabase) await supabase.auth.signOut()
      await clearLocalData()
      setResetOpen(false)
      await onChanged()
    } catch (error) { setResetError(error instanceof Error ? error.message : 'Your data could not be cleared.'); setResetting(false) }
  }
  const icon = status === 'failed' || status === 'offline' ? <CloudOff /> : status === 'syncing' ? <RefreshCw className="spin" /> : <Cloud />
  return <><header className="page-header"><div><p className="eyebrow">Your pocket, your rules</p><h1>Settings</h1></div></header><section className="settings-grid"><article className="settings-card"><div className="settings-heading"><span className="mini-icon"><ShieldCheck /></span><div><h2>Backup & sync</h2><p>Optional and private to your account.</p></div></div><div className={`sync-state ${status}`}>{icon}<div><strong>{status === 'synced' ? 'Up to date' : status === 'syncing' ? 'Syncing' : status === 'failed' ? 'Needs attention' : status === 'offline' ? 'Offline' : 'This device only'}</strong><span>{message}</span></div></div>{!isCloudConfigured ? <div className="setup-note"><strong>Cloud sync is ready to configure.</strong><span>Add your Supabase URL and publishable key to <code>.env.local</code>, then enable Google in Supabase Auth.</span></div> : session ? <div className="settings-actions"><button className="button primary" disabled={status === 'syncing'} onClick={() => void sync()} type="button"><RefreshCw size={16} /> Sync now</button><button className="button ghost" onClick={() => void supabase?.auth.signOut()} type="button"><LogOut size={16} /> Sign out</button></div> : <button className="button google-button" onClick={() => void signIn()} type="button"><span>G</span> Continue with Google</button>}</article><article className="settings-card"><div className="settings-heading"><span className="mini-icon">{settings.theme === 'dark' ? <Moon /> : <Sun />}</span><div><h2>Appearance</h2><p>Choose what feels easiest on your eyes.</p></div></div><div className="theme-options">{(['system', 'light', 'dark'] as const).map((theme) => <button className={settings.theme === theme ? 'active' : ''} key={theme} onClick={() => void setTheme(theme)} type="button">{theme[0].toUpperCase() + theme.slice(1)}</button>)}</div></article><article className="settings-card full"><h2>Money settings</h2><dl><div><dt>Primary currency</dt><dd>{settings.currency}</dd></div><div><dt>Monthly plan</dt><dd>{new Intl.NumberFormat(undefined, { style: 'currency', currency: settings.currency }).format(settings.monthlyLimitMinor / 100)}</dd></div></dl><p className="section-copy">Currency changes are intentionally disabled in the MVP because historical transactions are never converted automatically.</p></article><CategoryManager categories={categories} onChanged={onChanged} /><article className="settings-card full danger-zone"><div><h2>Start fresh</h2><p>Clear this workspace and return to onboarding. This cannot be undone.</p></div><button className="button danger-button" onClick={() => { setConfirmation(''); setResetScope('device'); setResetError(''); setResetOpen(true) }} type="button"><Trash2 size={16} /> Start fresh</button></article></section><Dialog.Root open={resetOpen} onOpenChange={setResetOpen}><Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content compact" aria-describedby="reset-description"><div className="dialog-heading"><div><p className="eyebrow">Permanent reset</p><Dialog.Title>Delete your GentleSpend data?</Dialog.Title></div><Dialog.Close className="icon-button" aria-label="Close"><X /></Dialog.Close></div><Dialog.Description id="reset-description">Choose where to clear your data. You will return to the first-time setup.</Dialog.Description><div className="reset-options"><label><input checked={resetScope === 'device'} name="reset-scope" onChange={() => setResetScope('device')} type="radio" /><span><strong>This device</strong><small>Clears local data and signs out. Synced data stays in your account.</small></span></label><label className={!session ? 'disabled' : ''}><input checked={resetScope === 'everywhere'} disabled={!session} name="reset-scope" onChange={() => setResetScope('everywhere')} type="radio" /><span><strong>Everywhere</strong><small>{session ? 'Clears this device and all data synced to your account.' : 'Sign in to clear synced data.'}</small></span></label></div><label>Type <strong>DELETE</strong> to confirm<input autoComplete="off" aria-label="Type DELETE to confirm" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label>{resetError && <p className="form-error" role="alert">{resetError}</p>}<div className="dialog-footer"><Dialog.Close className="button ghost" disabled={resetting} type="button">Cancel</Dialog.Close><button className="button danger-button" disabled={confirmation !== 'DELETE' || resetting} onClick={() => void reset()} type="button">{resetting ? 'Clearing…' : 'Delete data'}</button></div></Dialog.Content></Dialog.Portal></Dialog.Root></>
}
