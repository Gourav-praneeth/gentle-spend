export const supportedCurrencies = [
  { code: 'USD', name: 'US dollar', symbol: '$' },
  { code: 'INR', name: 'Indian rupee', symbol: '₹' },
  { code: 'PHP', name: 'Philippine peso', symbol: '₱' },
] as const

export type SupportedCurrency = typeof supportedCurrencies[number]['code']

export function isSupportedCurrency(value: string): value is SupportedCurrency {
  return supportedCurrencies.some(({ code }) => code === value)
}

export function currencyDetails(value: string) {
  return supportedCurrencies.find(({ code }) => code === value)
}
