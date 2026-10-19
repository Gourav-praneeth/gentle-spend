import { db } from './db'
import { seedDemoData } from './demo'
import { loadSnapshot } from './repository'

describe('demo data', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(async () => { await db.delete() })

  it('fills all major features without replacing existing user data', async () => {
    const now = new Date('2026-10-16T12:00:00.000Z')
    expect(await seedDemoData(now)).toBe(true)
    const snapshot = await loadSnapshot()
    expect(snapshot.settings?.monthlyLimitMinor).toBe(420000)
    expect(snapshot.categories.length).toBeGreaterThan(5)
    expect(snapshot.transactions.length).toBeGreaterThan(30)
    expect(snapshot.budgets).toHaveLength(5)
    expect(snapshot.recurring).toHaveLength(3)
    expect(await seedDemoData(now)).toBe(false)
    expect((await loadSnapshot()).transactions).toHaveLength(snapshot.transactions.length)
  })

  it('can fill an empty profile that already completed onboarding', async () => {
    await db.settings.put({ id: 'profile', currency: 'USD', monthlyLimitMinor: 250000, onboardingComplete: true, theme: 'system', recentCategoryIds: [], updatedAt: '2026-10-16T10:00:00.000Z' })
    expect(await seedDemoData(new Date('2026-10-16T12:00:00.000Z'))).toBe(true)
    expect((await loadSnapshot()).transactions.length).toBeGreaterThan(30)
  })
})
