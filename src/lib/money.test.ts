import { formatMoney, safeToSpend, toMinorUnits } from './money'

describe('money helpers', () => {
  it('uses integer minor units without floating point drift', () => {
    expect(toMinorUnits('10.235')).toBe(1024)
    expect(toMinorUnits('1,234.56')).toBe(123456)
  })
  it('calculates safe to spend and permits an honest negative result', () => {
    expect(safeToSpend(100_00, 73_25)).toBe(26_75)
    expect(safeToSpend(100_00, 120_00)).toBe(-20_00)
  })
  it('formats the selected currency', () => {
    expect(formatMoney(123456, 'USD')).toMatch(/1,234\.56/)
    expect(formatMoney(123456, 'INR')).toContain('₹')
    expect(formatMoney(123456, 'PHP')).toContain('₱')
  })
})
