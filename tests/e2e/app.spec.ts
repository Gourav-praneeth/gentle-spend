import { expect, test, type Page } from '@playwright/test'

async function onboard(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /make spending feel lighter/i })).toBeVisible()
  await page.getByRole('button', { name: /continue/i }).click()
  await page.getByLabel('Monthly spending plan').fill('3000')
  await page.getByRole('button', { name: /continue/i }).click()
  await page.getByRole('button', { name: /start tracking/i }).click()
  await expect(page.getByRole('heading', { name: /your month, at a glance/i })).toBeVisible()
  await expect(page.getByText('No transactions here yet.')).toBeVisible()
}

test('onboards and records an expense', async ({ page }) => {
  await onboard(page)
  await page.getByRole('button', { name: 'Add expense' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('input[inputmode="decimal"]').fill('12.50')
  await dialog.getByLabel('What was it for?').fill('Lunch')
  await dialog.getByRole('button', { name: 'Add expense' }).click()
  await expect(page.getByText('Lunch')).toBeVisible()
  await expect(page.getByText('$2,987.50')).toBeVisible()
})

test('navigation adapts to the viewport', async ({ page }, testInfo) => {
  await onboard(page)
  const mobile = testInfo.project.name.startsWith('mobile')
  await page.screenshot({ path: `test-results/${testInfo.project.name}-home.png`, fullPage: true })
  const navigation = page.getByRole('navigation', { name: mobile ? 'Mobile navigation' : 'Main navigation' })
  await expect(navigation).toBeVisible()
  await navigation.getByRole('button', { name: 'Budgets' }).click()
  await expect(page.getByRole('heading', { name: 'Budgets' })).toBeVisible()
})
