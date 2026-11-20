import { expect, test, type Page } from '@playwright/test'

async function onboard(page: Page, path = '/') {
  await page.goto(path)
  await expect(page.getByRole('heading', { name: /make spending feel lighter/i })).toBeVisible()
  await page.getByRole('button', { name: /continue/i }).click()
  await page.getByLabel('Monthly spending plan').fill('3000')
  await page.getByRole('button', { name: /continue/i }).click()
  await page.getByRole('button', { name: /start tracking/i }).click()
  await expect(page.getByRole('heading', { name: /your month, at a glance/i })).toBeVisible()
  await expect(page.getByText('No transactions here yet.')).toBeVisible()
}

async function measuredContrast(page: Page, foregroundSelector: string, backgroundSelector = foregroundSelector) {
  return page.evaluate(({ foregroundSelector, backgroundSelector }) => {
    const foreground = document.querySelector(foregroundSelector)
    const background = document.querySelector(backgroundSelector)
    if (!foreground || !background) throw new Error('Could not find contrast target.')
    const channels = (value: string) => (value.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
    const luminance = (value: string) => {
      const [red, green, blue] = channels(value).map((channel) => {
        const normalized = channel / 255
        return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue
    }
    const foregroundLuminance = luminance(getComputedStyle(foreground).color)
    const backgroundLuminance = luminance(getComputedStyle(background).backgroundColor)
    return (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05)
  }, { foregroundSelector, backgroundSelector })
}

async function addTransaction(page: Page, input: { amount: string; merchant: string; date: string; type?: 'expense' | 'income' }) {
  await page.getByRole('button', { name: 'Add transaction' }).click()
  const dialog = page.getByRole('dialog')
  if (input.type === 'income') await dialog.getByRole('button', { name: 'Income', exact: true }).click()
  await dialog.locator('input[inputmode="decimal"]').fill(input.amount)
  await dialog.getByLabel('What was it for?').fill(input.merchant)
  await dialog.getByLabel('Date').fill(input.date)
  await dialog.getByRole('button', { name: input.type === 'income' ? 'Add income' : 'Add expense' }).click()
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

test('saves and reuses a quick-add template', async ({ page }) => {
  await onboard(page)
  await page.getByRole('button', { name: 'Add expense' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('input[inputmode="decimal"]').fill('18.75')
  await dialog.getByLabel('What was it for?').fill('Weekly market')
  await dialog.getByText('Save as quick add').click()
  await dialog.getByRole('button', { name: 'Add expense' }).click()
  await expect(page.getByRole('button', { name: 'Use Weekly market template' })).toBeVisible()
  await page.getByRole('button', { name: 'Use Weekly market template' }).click()
  await expect(page.getByRole('dialog').getByLabel('What was it for?')).toHaveValue('Weekly market')
  await expect(page.getByRole('dialog').locator('input[inputmode="decimal"]')).toHaveValue('18.75')
})

test('filters activity by type, category, and date', async ({ page }) => {
  await onboard(page)
  await page.getByRole('button', { name: 'Add expense' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('input[inputmode="decimal"]').fill('12.50')
  await dialog.getByLabel('What was it for?').fill('Filterable lunch')
  await dialog.getByRole('button', { name: 'Food & dining' }).click()
  await dialog.getByRole('button', { name: 'Add expense' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Activity' }).click()
  await expect(page.getByText('1 transaction')).toBeVisible()
  await page.getByLabel('Filter by type').selectOption('income')
  await expect(page.getByText('No transactions here yet.')).toBeVisible()
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await page.getByLabel('Filter by category').selectOption({ label: 'Food & dining' })
  await expect(page.getByText('Filterable lunch')).toBeVisible()
  await page.getByLabel('Filter by date').selectOption('custom')
  await page.getByLabel('Filter to date').fill('2000-01-01')
  await expect(page.getByText('No transactions here yet.')).toBeVisible()
})

test('changes insight ranges and exports only the selected period', async ({ page }, testInfo) => {
  await onboard(page)
  const today = await page.evaluate(() => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map((part) => [part.type, part.value]))
    return `${parts.year}-${parts.month}-${parts.day}`
  })
  const previousMonth = new Date(`${today.slice(0, 7)}-01T12:00:00.000Z`)
  previousMonth.setUTCMonth(previousMonth.getUTCMonth() - 1)
  const previousKey = previousMonth.toISOString().slice(0, 7)
  const previousEnd = new Date(Date.UTC(previousMonth.getUTCFullYear(), previousMonth.getUTCMonth() + 1, 0)).toISOString().slice(0, 10)

  await addTransaction(page, { amount: '15', merchant: 'Current expense', date: today })
  await addTransaction(page, { amount: '50', merchant: 'Current income', date: today, type: 'income' })
  await addTransaction(page, { amount: '25', merchant: 'Previous expense', date: `${previousKey}-15` })
  await page.getByRole('navigation').getByRole('button', { name: 'Insights' }).click()

  await page.getByLabel('Insight reporting period').selectOption('this-month')
  await expect(page.getByLabel('Selected period totals')).toContainText('$15.00')
  await expect(page.getByLabel('Selected period totals')).toContainText('$50.00')
  await expect(page.getByText('1 expense entry')).toBeVisible()

  await page.getByLabel('Insight reporting period').selectOption('custom')
  await page.getByLabel('Insight start date').fill(`${previousKey}-01`)
  await page.getByLabel('Insight end date').fill(previousEnd)
  await expect(page.getByLabel('Selected period totals')).toContainText('$25.00')
  await expect(page.getByText(/1 transaction from/)).toBeVisible()

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export range' }).click()
  expect((await downloadPromise).suggestedFilename()).toBe(`gentle-spend-${previousKey}-01-to-${previousEnd}.csv`)
  await page.screenshot({ path: `test-results/${testInfo.project.name}-insights-range.png`, fullPage: true })
})

test('adds a category and makes it available for quick entry', async ({ page }) => {
  await onboard(page)
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /categories/i }).click()
  await page.getByRole('button', { name: 'Add category' }).click()
  const categoryDialog = page.getByRole('dialog')
  await categoryDialog.getByLabel('Category name').fill('Parking')
  await categoryDialog.getByRole('button', { name: 'Car' }).click()
  await categoryDialog.getByRole('button', { name: 'Save category' }).click()
  await expect(page.getByText('Parking')).toBeVisible()
  await page.getByRole('button', { name: 'Add transaction' }).click()
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Parking' })).toBeVisible()
})

test('requires confirmation and starts a fresh local workspace', async ({ page }) => {
  await onboard(page)
  await page.getByRole('button', { name: 'Add expense' }).click()
  const transactionDialog = page.getByRole('dialog')
  await transactionDialog.locator('input[inputmode="decimal"]').fill('9.25')
  await transactionDialog.getByLabel('What was it for?').fill('Temporary entry')
  await transactionDialog.getByRole('button', { name: 'Add expense' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /data & privacy/i }).click()
  await page.getByRole('button', { name: 'Start fresh' }).click()
  const resetDialog = page.getByRole('dialog')
  await expect(resetDialog.getByRole('button', { name: 'Delete data' })).toBeDisabled()
  await resetDialog.getByLabel('Type DELETE to confirm').fill('DELETE')
  await resetDialog.getByRole('button', { name: 'Delete data' }).click()
  await expect(page.getByRole('heading', { name: /make spending feel lighter/i })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: /make spending feel lighter/i })).toBeVisible()
})

test('customizes and persists the app color across themes', async ({ page }, testInfo) => {
  await onboard(page)
  await page.getByRole('button', { name: 'Add expense' }).click()
  let dialog = page.getByRole('dialog')
  await dialog.locator('input[inputmode="decimal"]').fill('4000')
  await dialog.getByLabel('What was it for?').fill('Large expense')
  await dialog.getByRole('button', { name: 'Add expense' }).click()
  await page.getByRole('button', { name: 'Add transaction' }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Income' }).click()
  await dialog.locator('input[inputmode="decimal"]').fill('100')
  await dialog.getByLabel('What was it for?').fill('Pay')
  await dialog.getByRole('button', { name: 'Add income' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /appearance/i }).click()

  const ocean = page.getByRole('button', { name: 'Use Ocean app color' })
  const oceanBox = await ocean.boundingBox()
  expect(oceanBox?.height).toBeGreaterThanOrEqual(44)
  await ocean.click()
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())).toBe('#245B78')
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#245B78')

  await page.getByLabel('Choose a custom app color').fill('#7c3aed')
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())).toBe('#7C3AED')
  const lightSoft = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent-soft').trim())
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent-soft').trim())).not.toBe(lightSoft)
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.+/)
  await page.getByRole('button', { name: 'Dark' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.screenshot({ path: `test-results/${testInfo.project.name}-appearance.png`, fullPage: true })

  await page.reload()
  await expect(page.getByRole('heading', { name: /your month, at a glance/i })).toBeVisible()
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())).toBe('#7C3AED')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('.hero-card.negative')).toHaveCSS('background-color', 'rgb(124, 76, 64)')
  await expect(page.locator('.amount.income')).toHaveCSS('color', 'rgb(56, 118, 87)')

  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /appearance/i }).click()
  await page.getByRole('button', { name: 'Reset to Gentle green' }).click()
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())).toBe('#255F4B')
})

test('keeps the dark home action and recurring panel easy to read', async ({ page }, testInfo) => {
  await onboard(page)
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /appearance/i }).click()
  await page.getByRole('button', { name: 'Dark' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Home' }).click()

  expect(await measuredContrast(page, '.hero-card button')).toBeGreaterThanOrEqual(4.5)
  await page.screenshot({ path: `test-results/${testInfo.project.name}-dark-home.png`, fullPage: false })

  await page.getByRole('navigation').getByRole('button', { name: 'Activity' }).click()
  await page.getByRole('button', { name: 'Create recurring' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name').fill('Rent')
  await dialog.getByLabel('Amount').fill('1600')
  await dialog.getByRole('button', { name: 'Create recurring' }).click()
  await expect(page.getByText('Rent · $1,600.00 monthly')).toBeVisible()

  expect(await measuredContrast(page, '.recurring-panel strong', '.recurring-panel')).toBeGreaterThanOrEqual(4.5)
  expect(await measuredContrast(page, '.recurring-chip span', '.recurring-chip')).toBeGreaterThanOrEqual(4.5)
  await page.screenshot({ path: `test-results/${testInfo.project.name}-dark-contrast.png`, fullPage: false })
})

test('keeps settings compact and opens focused views', async ({ page }, testInfo) => {
  await onboard(page)
  await page.getByRole('button', { name: 'Add expense' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('input[inputmode="decimal"]').fill('14.25')
  await dialog.getByLabel('What was it for?').fill('Settings export check')
  await dialog.getByRole('button', { name: 'Add expense' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()

  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
  await expect(page.getByRole('button', { name: /spending plan/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /currency.*us dollar/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /appearance/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /categories/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /app & device/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /data & privacy/i })).toBeVisible()
  await page.screenshot({ path: `test-results/${testInfo.project.name}-settings-overview.png`, fullPage: true })

  const appearance = page.getByRole('button', { name: /appearance/i })
  await appearance.click()
  await expect(page.getByRole('heading', { name: 'Appearance' })).toBeFocused()
  await page.getByRole('button', { name: 'Back to settings' }).click()
  await expect(appearance).toBeFocused()

  await page.getByRole('button', { name: /data & privacy/i }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export all transactions' }).click()
  expect((await downloadPromise).suggestedFilename()).toMatch(/^gentle-spend-all-transactions-\d{4}-\d{2}-\d{2}\.csv$/)
  await page.getByRole('button', { name: 'Back to settings' }).click()
  await page.getByRole('button', { name: /spending plan/i }).click()
  await expect(page.getByRole('heading', { name: 'Budgets' })).toBeVisible()
})

test('changes the app currency to Philippine peso without converting amounts', async ({ page }, testInfo) => {
  await onboard(page)
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /currency.*us dollar/i }).click()
  await page.getByRole('radio', { name: /philippine peso/i }).check()
  await expect(page.getByText('₱3,000.00')).toBeVisible()
  await page.getByRole('button', { name: 'Apply currency' }).click()
  await expect(page.getByText(/philippine peso is now your app currency/i)).toBeVisible()
  await page.screenshot({ path: `test-results/${testInfo.project.name}-currency.png`, fullPage: true })

  await page.getByRole('button', { name: 'Back to settings' }).click()
  await expect(page.getByRole('button', { name: /currency.*philippine peso.*php/i })).toBeVisible()
  await page.reload()
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByRole('button', { name: /currency.*philippine peso.*php/i })).toBeVisible()
  await page.getByRole('button', { name: /appearance/i }).click()
  await page.getByRole('button', { name: 'Dark' }).click()
  await page.getByRole('button', { name: 'Back to settings' }).click()
  await page.getByRole('button', { name: /currency.*philippine peso.*php/i }).click()
  await expect(page.getByRole('radio', { name: /philippine peso/i })).toBeChecked()
  await page.screenshot({ path: `test-results/${testInfo.project.name}-currency-dark.png`, fullPage: true })
})

test('opens a direct income shortcut after onboarding and consumes the action', async ({ page }) => {
  await onboard(page)
  await page.goto('/?action=add-income&source=shortcut')

  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Income', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL(/source=shortcut/)
  await expect(page).not.toHaveURL(/action=/)
})

test('offers install guidance, browser prompting, and quick-action guidance', async ({ page }, testInfo) => {
  await onboard(page)
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt') as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'dismissed'; platform: string }> }
    event.prompt = async () => { (window as typeof window & { installPrompted?: boolean }).installPrompted = true }
    event.userChoice = Promise.resolve({ outcome: 'dismissed', platform: 'web' })
    window.dispatchEvent(event)
  })
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /app & device/i }).click()

  await page.getByRole('button', { name: 'Install GentleSpend' }).click()
  await expect.poll(() => page.evaluate(() => (window as typeof window & { installPrompted?: boolean }).installPrompted)).toBe(true)
  await expect(page.getByText(/Install canceled/i)).toBeVisible()
  await expect(page.getByRole('list', { name: 'Available app shortcuts' })).toContainText('Add expense')
  await expect(page.getByRole('list', { name: 'Available app shortcuts' })).toContainText('Add income')
  await expect(page.getByRole('link', { name: 'Add expense' })).toHaveAttribute('href', '?action=add-expense')
  await expect(page.getByRole('link', { name: 'Add income' })).toHaveAttribute('href', '?action=add-income')
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.locator('.install-settings').screenshot({ path: `test-results/${testInfo.project.name}-install-settings.png` })
})
