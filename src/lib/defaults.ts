import type { Category, TransactionType } from './types'

const expenseCategories = [
  ['Food & dining', 'Utensils', '#d98d5f'],
  ['Groceries', 'ShoppingBasket', '#72976f'],
  ['Transport', 'Car', '#6689a8'],
  ['Home', 'House', '#a77c65'],
  ['Fun', 'Sparkles', '#a478a6'],
  ['Health', 'HeartPulse', '#c86b73'],
  ['Bills', 'ReceiptText', '#817768'],
] as const

const incomeCategories = [
  ['Salary', 'BriefcaseBusiness', '#4f8a6e'],
  ['Other income', 'CircleDollarSign', '#6d8f69'],
] as const

export function makeDefaultCategories(selectedNames?: string[]): Category[] {
  const now = new Date().toISOString()
  const build = (values: readonly (readonly [string, string, string])[], type: TransactionType, names?: string[]) =>
    values
      .filter(([name]) => !names || names.includes(name))
      .map(([name, icon, color]) => ({
        id: crypto.randomUUID(), name, icon, color, type, archived: false, updatedAt: now,
      }))
  return [...build(expenseCategories, 'expense', selectedNames), ...build(incomeCategories, 'income')]
}

export const defaultExpenseNames = expenseCategories.map(([name]) => name)
