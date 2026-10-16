import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { format, isToday, isYesterday } from 'date-fns'
import { formatMoney } from '../lib/money'
import type { Category, Transaction } from '../lib/types'
import { CategoryIcon } from './CategoryIcon'

function dateLabel(value: string) { const date = new Date(value); if (isToday(date)) return 'Today'; if (isYesterday(date)) return 'Yesterday'; return format(date, 'EEEE, MMM d') }

export function TransactionList({ transactions, categories, currency, onEdit, onDelete }: { transactions: Transaction[]; categories: Category[]; currency: string; onEdit: (transaction: Transaction) => void; onDelete: (transaction: Transaction) => void }) {
  if (!transactions.length) return <div className="empty-inline"><p>No transactions here yet.</p><span>Your first entry will show up right away.</span></div>
  const grouped = transactions.reduce<Record<string, Transaction[]>>((result, item) => {
    const key = item.occurredAt.slice(0, 10)
    result[key] = [...(result[key] ?? []), item]
    return result
  }, {})
  return <div className="transaction-groups">{Object.entries(grouped).map(([date, items]) => <section key={date}><h3>{dateLabel(`${date}T12:00:00`)}</h3><div className="transaction-list">{items.map((item) => { const category = categories.find((candidate) => candidate.id === item.categoryId); return <article className="transaction-row" key={item.id}><span className="transaction-icon" style={{ color: category?.color, background: `${category?.color ?? '#888'}1c` }}><CategoryIcon name={category?.icon ?? ''} /></span><div className="transaction-copy"><strong>{item.merchant}</strong><span>{category?.name ?? 'Uncategorized'}{item.note ? ` · ${item.note}` : ''}</span></div><span className={item.type === 'income' ? 'amount income' : 'amount'}>{item.type === 'income' ? '+' : '−'}{formatMoney(item.amountMinor, currency)}</span><DropdownMenu.Root><DropdownMenu.Trigger className="more-button" aria-label={`Actions for ${item.merchant}`}><MoreHorizontal /></DropdownMenu.Trigger><DropdownMenu.Portal><DropdownMenu.Content className="dropdown-content" align="end"><DropdownMenu.Item onSelect={() => onEdit(item)}><Pencil size={15} /> Edit</DropdownMenu.Item><DropdownMenu.Item className="danger" onSelect={() => onDelete(item)}><Trash2 size={15} /> Delete</DropdownMenu.Item></DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root></article> })}</div></section>)}</div>
}
