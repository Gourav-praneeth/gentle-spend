import { safeToSpend } from './money'

describe('budget calculations', () => {
  it('keeps category guardrails separate from the overall plan', () => {
    const overall = 250000
    const expenses = 82550
    expect(safeToSpend(overall, expenses)).toBe(167450)
  })
})
