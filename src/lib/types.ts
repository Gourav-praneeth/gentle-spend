export type TransactionType = 'expense' | 'income'
export type RecurrenceFrequency = 'weekly' | 'monthly' | 'yearly'

export interface AppSettings {
  id: 'profile'
  currency: string
  monthlyLimitMinor: number
  onboardingComplete: boolean
  theme: 'light' | 'dark' | 'system'
  accentColor: string
  recentCategoryIds: string[]
  ownerId?: string
  updatedAt: string
  deletedAt?: string
}

export interface Category {
  id: string
  name: string
  icon: string
  color: string
  type: TransactionType
  archived: boolean
  ownerId?: string
  updatedAt: string
  deletedAt?: string
}

export interface Transaction {
  id: string
  type: TransactionType
  amountMinor: number
  currency: string
  categoryId: string
  merchant: string
  note: string
  occurredAt: string
  recurrenceId?: string
  recurrenceOccurrence?: string
  ownerId?: string
  createdAt: string
  updatedAt: string
  deletedAt?: string
}

export interface CategoryBudget {
  id: string
  categoryId: string
  month: string
  limitMinor: number
  ownerId?: string
  updatedAt: string
  deletedAt?: string
}

export interface RecurringRule {
  id: string
  type: TransactionType
  amountMinor: number
  currency: string
  categoryId: string
  merchant: string
  note: string
  frequency: RecurrenceFrequency
  startDate: string
  nextDueDate: string
  endDate?: string
  paused: boolean
  ownerId?: string
  updatedAt: string
  deletedAt?: string
}

export interface QuickTemplate {
  id: string
  type: TransactionType
  amountMinor: number
  currency: string
  categoryId: string
  merchant: string
  note: string
  ownerId?: string
  updatedAt: string
}
