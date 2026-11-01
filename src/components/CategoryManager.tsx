import * as Dialog from '@radix-ui/react-dialog'
import { Archive, ArchiveRestore, Pencil, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { saveCategory, setCategoryArchived } from '../lib/repository'
import { categoryIconNames } from '../lib/category-icons'
import type { Category, TransactionType } from '../lib/types'
import { CategoryIcon } from './CategoryIcon'

const colors = ['#d98d5f', '#72976f', '#6689a8', '#a77c65', '#a478a6', '#c86b73', '#817768', '#4f8a6e']

export function CategoryManager({ categories, onChanged }: { categories: Category[]; onChanged: () => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Category>()
  const [name, setName] = useState('')
  const [type, setType] = useState<TransactionType>('expense')
  const [icon, setIcon] = useState<string>('ReceiptText')
  const [color, setColor] = useState(colors[0])
  const [error, setError] = useState('')
  const activeCounts = { expense: categories.filter((item) => item.type === 'expense' && !item.archived).length, income: categories.filter((item) => item.type === 'income' && !item.archived).length }

  function begin(category?: Category) {
    setEditing(category)
    setName(category?.name ?? '')
    setType(category?.type ?? 'expense')
    setIcon(category?.icon ?? 'ReceiptText')
    setColor(category?.color ?? colors[0])
    setError('')
    setOpen(true)
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    try {
      await saveCategory({ id: editing?.id, name, type, icon, color })
      setOpen(false)
      await onChanged()
    } catch (nextError) { setError(nextError instanceof Error ? nextError.message : 'Category could not be saved.') }
  }
  async function toggle(category: Category) {
    try { setError(''); await setCategoryArchived(category.id, !category.archived); await onChanged() }
    catch (nextError) { setError(nextError instanceof Error ? nextError.message : 'Category could not be updated.') }
  }

  return <article className="settings-card full category-manager"><div className="settings-heading category-manager-heading"><div><h2>Categories</h2><p>Shape quick entry around the way you spend.</p></div><button className="button ghost" onClick={() => begin()} type="button"><Plus size={16} /> Add category</button></div>{error && !open && <p className="form-error" role="alert">{error}</p>}<div className="category-groups">{(['expense', 'income'] as const).map((group) => <section key={group}><h3>{group === 'expense' ? 'Expenses' : 'Income'}</h3><div className="managed-category-list">{categories.filter((item) => item.type === group).map((category) => <div className={category.archived ? 'managed-category archived' : 'managed-category'} key={category.id}><span className="transaction-icon" style={{ color: category.color, background: `${category.color}1c` }}><CategoryIcon name={category.icon} /></span><div><strong>{category.name}</strong><small>{category.archived ? 'Archived · still shown in history' : 'Available for new entries'}</small></div><button className="icon-button" aria-label={`Edit ${category.name}`} onClick={() => begin(category)} type="button"><Pencil size={16} /></button><button className="icon-button" aria-label={`${category.archived ? 'Restore' : 'Archive'} ${category.name}`} disabled={!category.archived && activeCounts[category.type] <= 1} onClick={() => void toggle(category)} title={!category.archived && activeCounts[category.type] <= 1 ? `Keep at least one ${category.type} category active` : undefined} type="button">{category.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}</button></div>)}</div></section>)}</div><Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content compact" aria-describedby="category-description"><div className="dialog-heading"><div><p className="eyebrow">Personalize quick entry</p><Dialog.Title>{editing ? 'Edit category' : 'Add category'}</Dialog.Title></div><Dialog.Close className="icon-button" aria-label="Close"><X /></Dialog.Close></div><Dialog.Description id="category-description">Choose a clear name, type, icon, and color.</Dialog.Description><form onSubmit={(event) => void submit(event)}><label>Category name<input autoFocus value={name} onChange={(event) => setName(event.target.value)} /></label><label>Type<select aria-label="Category type" disabled={Boolean(editing)} value={type} onChange={(event) => setType(event.target.value as TransactionType)}><option value="expense">Expense</option><option value="income">Income</option></select></label><fieldset><legend>Icon</legend><div className="icon-options">{categoryIconNames.map((option) => <button aria-label={option} aria-pressed={icon === option} className={icon === option ? 'active' : ''} key={option} onClick={() => setIcon(option)} type="button"><CategoryIcon name={option} /></button>)}</div></fieldset><fieldset><legend>Color</legend><div className="color-options">{colors.map((option) => <button aria-label={`Use color ${option}`} aria-pressed={color === option} className={color === option ? 'active' : ''} key={option} onClick={() => setColor(option)} style={{ background: option }} type="button" />)}</div></fieldset>{error && <p className="form-error" role="alert">{error}</p>}<div className="dialog-footer"><Dialog.Close className="button ghost" type="button">Cancel</Dialog.Close><button className="button primary" disabled={!name.trim()} type="submit">Save category</button></div></form></Dialog.Content></Dialog.Portal></Dialog.Root></article>
}
