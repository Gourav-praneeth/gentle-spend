export function toMinorUnits(value: string | number): number {
  const parsed = typeof value === 'number' ? value : Number(value.replace(/,/g, ''))
  if (!Number.isFinite(parsed)) return 0
  return Math.round(parsed * 100)
}

export function fromMinorUnits(value: number): string {
  return (value / 100).toFixed(2)
}

export function formatMoney(value: number, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(value / 100)
}

export function safeToSpend(monthlyLimitMinor: number, expensesMinor: number): number {
  return monthlyLimitMinor - expensesMinor
}
