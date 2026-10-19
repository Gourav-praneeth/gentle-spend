import { addMonths, formatISO, setDate, subMonths } from 'date-fns'
import { db } from './db'
import { makeDefaultCategories } from './defaults'
import type { AppSettings, CategoryBudget, RecurringRule, Transaction, TransactionType } from './types'

type DemoTransaction = [monthsAgo: number, day: number, type: TransactionType, amountMinor: number, category: string, merchant: string, note?: string]

const demoTransactions: DemoTransaction[] = [
  [0, 1, 'income', 520000, 'Salary', 'Acme Studio', 'Monthly paycheck'],
  [0, 2, 'expense', 160000, 'Home', 'Oak Street Apartments', 'Rent'],
  [0, 4, 'expense', 12468, 'Groceries', 'Green Market'],
  [0, 6, 'expense', 18536, 'Bills', 'Utilities bundle'],
  [0, 8, 'expense', 2840, 'Transport', 'Metro card'],
  [0, 10, 'expense', 4860, 'Food & dining', 'Cedar Cafe', 'Lunch with Maya'],
  [0, 12, 'expense', 7900, 'Health', 'Wellness Pharmacy'],
  [0, 14, 'expense', 6425, 'Fun', 'Cinema House'],
  [0, 15, 'expense', 8825, 'Groceries', 'Neighborhood Foods'],
  [0, 16, 'expense', 4590, 'Transport', 'Fuel stop'],
  [1, 1, 'income', 520000, 'Salary', 'Acme Studio'], [1, 2, 'expense', 160000, 'Home', 'Oak Street Apartments'],
  [1, 5, 'expense', 32610, 'Groceries', 'Monthly groceries'], [1, 7, 'expense', 19250, 'Bills', 'Utilities bundle'],
  [1, 11, 'expense', 14280, 'Food & dining', 'Restaurants'], [1, 18, 'expense', 11200, 'Transport', 'Transit & fuel'], [1, 23, 'expense', 9600, 'Fun', 'Weekend plans'],
  [2, 1, 'income', 510000, 'Salary', 'Acme Studio'], [2, 2, 'expense', 160000, 'Home', 'Oak Street Apartments'],
  [2, 6, 'expense', 29780, 'Groceries', 'Monthly groceries'], [2, 9, 'expense', 18120, 'Bills', 'Utilities bundle'], [2, 15, 'expense', 16840, 'Food & dining', 'Restaurants'], [2, 21, 'expense', 13400, 'Health', 'Dental visit'],
  [3, 1, 'income', 510000, 'Salary', 'Acme Studio'], [3, 2, 'expense', 158000, 'Home', 'Oak Street Apartments'],
  [3, 5, 'expense', 34125, 'Groceries', 'Monthly groceries'], [3, 13, 'expense', 21980, 'Bills', 'Utilities bundle'], [3, 17, 'expense', 22450, 'Fun', 'Concert tickets'], [3, 22, 'expense', 15700, 'Transport', 'Transit & fuel'],
  [4, 1, 'income', 495000, 'Salary', 'Acme Studio'], [4, 2, 'expense', 158000, 'Home', 'Oak Street Apartments'],
  [4, 7, 'expense', 31200, 'Groceries', 'Monthly groceries'], [4, 12, 'expense', 17200, 'Food & dining', 'Restaurants'], [4, 19, 'expense', 18500, 'Health', 'Checkup'], [4, 25, 'expense', 20200, 'Bills', 'Utilities bundle'],
  [5, 1, 'income', 495000, 'Salary', 'Acme Studio'], [5, 2, 'expense', 158000, 'Home', 'Oak Street Apartments'],
  [5, 8, 'expense', 28900, 'Groceries', 'Monthly groceries'], [5, 14, 'expense', 12600, 'Transport', 'Transit & fuel'], [5, 20, 'expense', 14800, 'Food & dining', 'Restaurants'], [5, 26, 'expense', 7200, 'Fun', 'Movie night'],
]

export async function seedDemoData(now = new Date()) {
  const existing = await db.settings.get('profile')
  if ((await db.transactions.count()) > 0) return false
  const savedCategories = (await db.categories.toArray()).filter((category) => !category.deletedAt)
  const categories = savedCategories.length ? savedCategories : makeDefaultCategories()
  const missingNames = makeDefaultCategories().filter((candidate) => !categories.some((category) => category.name === candidate.name))
  categories.push(...missingNames)
  const byName = new Map(categories.map((category) => [category.name, category]))
  const timestamp = now.toISOString()
  const settings: AppSettings = { ...existing, id: 'profile', currency: existing?.currency ?? 'USD', monthlyLimitMinor: 420000, onboardingComplete: true, theme: existing?.theme ?? 'system', recentCategoryIds: ['Groceries', 'Food & dining', 'Transport'].map((name) => byName.get(name)!.id), updatedAt: timestamp }
  const transactions: Transaction[] = demoTransactions.map(([monthsAgo, day, type, amountMinor, categoryName, merchant, note]) => {
    const base = subMonths(now, monthsAgo)
    const safeDay = Math.min(day, new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate())
    return { id: crypto.randomUUID(), type, amountMinor, currency: 'USD', categoryId: byName.get(categoryName)!.id, merchant, note: note ?? '', occurredAt: setDate(base, safeDay).toISOString(), createdAt: timestamp, updatedAt: timestamp }
  })
  const month = formatISO(now, { representation: 'date' }).slice(0, 7)
  const limits: Array<[string, number]> = [['Groceries', 50000], ['Food & dining', 25000], ['Transport', 20000], ['Fun', 18000], ['Health', 20000]]
  const budgets: CategoryBudget[] = limits.map(([name, limitMinor]) => ({ id: `${month}:${byName.get(name)!.id}`, categoryId: byName.get(name)!.id, month, limitMinor, updatedAt: timestamp }))
  const nextMonth = formatISO(addMonths(setDate(now, 1), 1), { representation: 'date' })
  const recurring: RecurringRule[] = [
    ['income', 520000, 'Salary', 'Acme Studio', 'monthly'], ['expense', 160000, 'Home', 'Oak Street Apartments', 'monthly'], ['expense', 1499, 'Bills', 'Streamly', 'monthly'],
  ].map(([type, amountMinor, categoryName, merchant, frequency]) => ({ id: crypto.randomUUID(), type: type as TransactionType, amountMinor: amountMinor as number, currency: 'USD', categoryId: byName.get(categoryName as string)!.id, merchant: merchant as string, note: 'Demo recurring item', frequency: frequency as 'monthly', startDate: now.toISOString().slice(0, 10), nextDueDate: nextMonth, paused: false, updatedAt: timestamp }))
  await db.transaction('rw', [db.settings, db.categories, db.transactions, db.budgets, db.recurring], async () => {
    await db.settings.put(settings); await db.categories.bulkPut(categories); await db.transactions.bulkPut(transactions); await db.budgets.bulkPut(budgets); await db.recurring.bulkPut(recurring)
  })
  return true
}
