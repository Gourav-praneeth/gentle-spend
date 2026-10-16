import type { Category, Transaction } from './types'

function cell(value: string | number | undefined): string {
  const text = value == null ? '' : String(value)
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function transactionsToCsv(transactions: Transaction[], categories: Category[]): string {
  const header = ['date', 'type', 'amount', 'currency', 'category', 'merchant', 'note', 'recurrence_id']
  const rows = transactions.map((item) => [item.occurredAt.slice(0, 10), item.type, (item.amountMinor / 100).toFixed(2), item.currency, categories.find((category) => category.id === item.categoryId)?.name ?? 'Uncategorized', item.merchant, item.note, item.recurrenceId])
  return [header, ...rows].map((row) => row.map(cell).join(',')).join('\n')
}

export function downloadCsv(contents: string, filename: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url; link.download = filename; link.click()
  URL.revokeObjectURL(url)
}
