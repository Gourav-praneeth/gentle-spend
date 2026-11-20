import { useState } from 'react'
import { Check, ChevronRight, WalletCards } from 'lucide-react'
import { defaultExpenseNames } from '../lib/defaults'
import { finishOnboarding } from '../lib/repository'
import { toMinorUnits } from '../lib/money'
import { buildAuthRedirectUrl, isCloudConfigured } from '../lib/cloud-config'
import { supportedCurrencies } from '../lib/currency'

export function Onboarding({ onComplete }: { onComplete: () => Promise<void> }) {
  const [step, setStep] = useState(0)
  const [currency, setCurrency] = useState('USD')
  const [limit, setLimit] = useState('2500')
  const [selected, setSelected] = useState<string[]>([...defaultExpenseNames])
  const [saving, setSaving] = useState(false)
  const [restoreError, setRestoreError] = useState('')

  async function finish() {
    setSaving(true)
    await finishOnboarding(currency, toMinorUnits(limit), selected)
    await onComplete()
  }

  async function restore() {
    setRestoreError('')
    const { supabase } = await import('../lib/supabase')
    if (!supabase) return setRestoreError('Cloud sync is not configured.')
    const { error } = await supabase!.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: buildAuthRedirectUrl(window.location.origin, import.meta.env.BASE_URL) },
    })
    if (error) setRestoreError(error.message)
  }

  return (
    <main className="onboarding" id="main-content">
      <div className="onboarding-card">
        <div className="onboarding-brand"><span className="brand-mark"><WalletCards size={22} /></span> GentleSpend</div>
        <div aria-label="Onboarding progress" aria-valuemax={3} aria-valuemin={1} aria-valuenow={step + 1} aria-valuetext={`Step ${step + 1} of 3`} className="step-dots" role="progressbar">
          {[0, 1, 2].map((index) => <i aria-hidden="true" className={index <= step ? 'done' : ''} key={index} />)}
        </div>
        {step === 0 && <section>
          <p className="eyebrow">Your money, without the noise</p>
          <h1>Let’s make spending feel lighter.</h1>
          <p className="lede">Choose the currency you use day to day. You can track privately on this device and connect later.</p>
          <label>Primary currency<select value={currency} onChange={(event) => setCurrency(event.target.value)}>{supportedCurrencies.map(({ code, name, symbol }) => <option key={code} value={code}>{code} · {name} ({symbol})</option>)}</select></label>
        </section>}
        {step === 1 && <section>
          <p className="eyebrow">A gentle boundary</p>
          <h1>What feels comfortable this month?</h1>
          <p className="lede">This is your overall spending limit—not a judgment. You can change it whenever life changes.</p>
          <label>Monthly spending plan<div className="money-input"><span>{currency}</span><input inputMode="decimal" min="0" value={limit} onChange={(event) => setLimit(event.target.value)} aria-label="Monthly spending plan" /></div></label>
        </section>}
        {step === 2 && <section>
          <p className="eyebrow">Make it yours</p>
          <h1>Which categories fit your life?</h1>
          <p className="lede">Start with these. You can customize them anytime.</p>
          <div className="category-picker">{defaultExpenseNames.map((name) => {
            const active = selected.includes(name)
            return <button aria-pressed={active} className={active ? 'selected' : ''} key={name} onClick={() => setSelected(active ? selected.filter((item) => item !== name) : [...selected, name])} type="button">{active && <Check aria-hidden="true" size={15} />}{name}</button>
          })}</div>
        </section>}
        <div className="onboarding-actions">
          {step > 0 && <button className="button ghost" onClick={() => setStep(step - 1)} type="button">Back</button>}
          <button className="button primary" disabled={(step === 1 && toMinorUnits(limit) <= 0) || (step === 2 && selected.length === 0) || saving} onClick={() => step < 2 ? setStep(step + 1) : void finish()} type="button">
            {step === 2 ? (saving ? 'Setting up…' : 'Start tracking') : <>Continue <ChevronRight size={18} /></>}
          </button>
        </div>
        {step === 0 && isCloudConfigured && <div className="restore-account">
          <span>Already use GentleSpend on another device?</span>
          <button className="text-button" onClick={() => void restore()} type="button">Restore with Google</button>
          {restoreError && <p className="form-error" role="alert">{restoreError}</p>}
        </div>}
      </div>
    </main>
  )
}
