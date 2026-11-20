import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(results.violations.map(({ id, impact, help, nodes }) => ({
    id,
    impact,
    help,
    targets: nodes.map((node) => node.target.join(' ')),
    details: nodes.map((node) => node.failureSummary),
  }))).toEqual([])
}

async function onboard(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /continue/i }).click()
  await page.getByLabel('Monthly spending plan').fill('3000')
  await page.getByRole('button', { name: /continue/i }).click()
  await page.getByRole('button', { name: /start tracking/i }).click()
  await expect(page.getByRole('heading', { name: /your month, at a glance/i })).toBeVisible()
}

test('onboarding and primary screens have no automated WCAG A or AA violations', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/')
  await expectAccessible(page)
  await onboard(page)

  for (const screen of ['Home', 'Activity', 'Budgets', 'Insights', 'Settings']) {
    await page.getByRole('navigation').getByRole('button', { name: screen, exact: true }).click()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expectAccessible(page)
  }

  for (const view of ['Account & sync', 'Currency', 'Appearance', 'Categories', 'App & device', 'Data & privacy']) {
    await page.getByRole('button', { name: new RegExp(view, 'i') }).first().click()
    await expect(page.getByRole('heading', { level: 1, name: view })).toBeVisible()
    await expectAccessible(page)
    await page.getByRole('button', { name: 'Back to settings' }).click()
  }
})

test('keyboard users can skip navigation, identify the current page, and leave a dialog', async ({ page }) => {
  await onboard(page)
  await page.keyboard.press('Home')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main-content')).toBeFocused()

  const activity = page.getByRole('navigation').getByRole('button', { name: 'Activity', exact: true }).first()
  await activity.click()
  await expect(activity).toHaveAttribute('aria-current', 'page')

  await page.getByRole('button', { name: 'Add transaction' }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('input[inputmode="decimal"]')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('button', { name: 'Add transaction' }).first()).toBeFocused()
})

test('reduced motion disables interface animation and transitions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await onboard(page)
  const motion = await page.evaluate(() => {
    const element = document.querySelector('.fab')!
    const style = getComputedStyle(element)
    return { animation: style.animationDuration, transition: style.transitionDuration }
  })
  expect(motion).toEqual({ animation: '0s', transition: '0s' })
})
