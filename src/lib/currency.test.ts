import { currencyDetails, isSupportedCurrency, supportedCurrencies } from './currency'

describe('supported currencies', () => {
  it('offers only the three app currencies', () => {
    expect(supportedCurrencies.map(({ code }) => code)).toEqual(['USD', 'INR', 'PHP'])
  })

  it('uses the correct Philippine peso details', () => {
    expect(currencyDetails('PHP')).toEqual({ code: 'PHP', name: 'Philippine peso', symbol: '₱' })
    expect(isSupportedCurrency('PHP')).toBe(true)
    expect(isSupportedCurrency('EUR')).toBe(false)
  })
})
