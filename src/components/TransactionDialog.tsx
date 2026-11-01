import * as Dialog from '@radix-ui/react-dialog'
import { ArrowDownLeft, ArrowUpRight, BookmarkPlus, X } from 'lucide-react'
import { useEffect, useMemo, useState, type RefObject } from 'react'
import { fromMinorUnits, toMinorUnits } from '../lib/money'
import { saveQuickTemplate, saveTransaction } from '../lib/repository'
import type { Category, QuickTemplate, Transaction, TransactionType } from '../lib/types'
import { CategoryIcon } from './CategoryIcon'

interface Props { open: boolean; onOpenChange: (open: boolean) => void; categories: Category[]; currency: string; initialType?: TransactionType; transaction?: Transaction; template?: QuickTemplate; onSaved: () => Promise<void>; returnFocusRef?: RefObject<HTMLElement | null> }

export function TransactionDialog({ open, onOpenChange, categories, currency, initialType, transaction, template, onSaved, returnFocusRef }: Props) {
  const [type, setType] = useState<TransactionType>('expense')
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [merchant, setMerchant] = useState('')
  const [note, setNote] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [saving, setSaving] = useState(false)
  const [saveAsTemplate, setSaveAsTemplate] = useState(false)
  const filtered = useMemo(() => categories.filter((item) => item.type === type && !item.archived), [categories, type])

  useEffect(() => {
    if (!open) return
    const nextType = transaction?.type ?? template?.type ?? initialType ?? 'expense'
    setType(nextType); setAmount(transaction ? fromMinorUnits(transaction.amountMinor) : template ? fromMinorUnits(template.amountMinor) : '')
    setCategoryId(transaction?.categoryId ?? template?.categoryId ?? categories.find((item) => item.type === nextType)?.id ?? '')
    setMerchant(transaction?.merchant ?? template?.merchant ?? ''); setNote(transaction?.note ?? template?.note ?? '')
    setDate(transaction?.occurredAt.slice(0, 10) ?? new Date().toISOString().slice(0, 10))
    setSaveAsTemplate(false)
  }, [open, initialType, transaction, template, categories])

  useEffect(() => { if (!filtered.some((item) => item.id === categoryId)) setCategoryId(filtered[0]?.id ?? '') }, [filtered, categoryId])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const amountMinor = toMinorUnits(amount)
    if (amountMinor <= 0 || !categoryId || !merchant.trim()) return
    setSaving(true)
    await saveTransaction({ id: transaction?.id, createdAt: transaction?.createdAt, ownerId: transaction?.ownerId, type, amountMinor, currency, categoryId, merchant: merchant.trim(), note: note.trim(), occurredAt: new Date(`${date}T12:00:00`).toISOString(), recurrenceId: transaction?.recurrenceId, recurrenceOccurrence: transaction?.recurrenceOccurrence })
    if (!transaction && saveAsTemplate) await saveQuickTemplate({ type, amountMinor, currency, categoryId, merchant: merchant.trim(), note: note.trim() })
    await onSaved(); setSaving(false); onOpenChange(false)
  }

  return <Dialog.Root open={open} onOpenChange={onOpenChange}><Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content" aria-describedby="transaction-description" onCloseAutoFocus={(event) => { if (!returnFocusRef?.current) return; event.preventDefault(); returnFocusRef.current.focus() }}><div className="dialog-heading"><div><p className="eyebrow">Quick entry</p><Dialog.Title>{transaction ? 'Edit transaction' : template ? `Add ${template.merchant}` : 'Add transaction'}</Dialog.Title></div><Dialog.Close className="icon-button" aria-label="Close"><X /></Dialog.Close></div><Dialog.Description id="transaction-description">Record an expense or income. Only the essentials are required.</Dialog.Description><form onSubmit={(event) => void submit(event)}><div className="segmented" aria-label="Transaction type" role="group"><button aria-pressed={type === 'expense'} className={type === 'expense' ? 'active' : ''} onClick={() => setType('expense')} type="button"><ArrowUpRight aria-hidden="true" size={17} /> Expense</button><button aria-pressed={type === 'income'} className={type === 'income' ? 'active income' : ''} onClick={() => setType('income')} type="button"><ArrowDownLeft aria-hidden="true" size={17} /> Income</button></div><label>Amount<div className="money-input full"><span>{currency}</span><input autoFocus inputMode="decimal" placeholder="0.00" value={amount} onChange={(event) => setAmount(event.target.value)} /></div></label><label>What was it for?<input placeholder={type === 'expense' ? 'Coffee, groceries, rent…' : 'Paycheck, refund…'} value={merchant} onChange={(event) => setMerchant(event.target.value)} /></label><fieldset><legend>Category</legend><div className="category-options">{filtered.map((item) => <button aria-pressed={categoryId === item.id} className={categoryId === item.id ? 'active' : ''} key={item.id} onClick={() => setCategoryId(item.id)} type="button"><span aria-hidden="true" style={{ background: `${item.color}22`, color: item.color }}><CategoryIcon name={item.icon} size={16} /></span>{item.name}</button>)}</div></fieldset><div className="form-grid"><label>Date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label><label>Note <small>optional</small><input placeholder="Add a little context" value={note} onChange={(event) => setNote(event.target.value)} /></label></div>{!transaction && <label className="template-toggle"><input checked={saveAsTemplate} onChange={(event) => setSaveAsTemplate(event.target.checked)} type="checkbox" /><BookmarkPlus aria-hidden="true" size={17} /><span><strong>Save as quick add</strong><small>Keep these details for next time on this device.</small></span></label>}<button className="button primary submit" disabled={saving || toMinorUnits(amount) <= 0 || !merchant.trim()} type="submit">{saving ? 'Saving…' : transaction ? 'Save changes' : `Add ${type}`}</button></form></Dialog.Content></Dialog.Portal></Dialog.Root>
}
