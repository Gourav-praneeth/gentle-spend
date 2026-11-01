import { clearQuickActionFromUrl, isInstalledApp, isIosDevice, quickActionFromUrl } from './install'

describe('PWA install and shortcut utilities', () => {
  it.each([
    ['https://gentlespend.app/?action=add-expense', 'expense'],
    ['https://gentlespend.app/gentle-spend/?action=add-income', 'income'],
    ['https://gentlespend.app/?action=unknown', undefined],
  ])('reads supported quick actions from %s', (url, expected) => {
    expect(quickActionFromUrl(url)).toBe(expected)
  })

  it('removes only the handled quick action', () => {
    expect(clearQuickActionFromUrl('https://gentlespend.app/gentle-spend/?verify=1&action=add-expense#top')).toBe('/gentle-spend/?verify=1#top')
  })

  it('recognizes iOS and standalone mode', () => {
    Object.defineProperty(window, 'matchMedia', { configurable: true, value: vi.fn().mockReturnValue({ matches: true }) })
    Object.defineProperty(navigator, 'userAgent', { configurable: true, value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })

    expect(isIosDevice()).toBe(true)
    expect(isInstalledApp()).toBe(true)
  })
})
