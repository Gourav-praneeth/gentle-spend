import { ACCENT_PRESETS, DEFAULT_ACCENT_COLOR, contrastRatio, deriveAccentTokens, mixColors, normalizeAccentColor, readableForeground } from './accent'

describe('app accent colors', () => {
  it('normalizes valid hex colors and safely defaults invalid values', () => {
    expect(normalizeAccentColor(' #2a6b7c ')).toBe('#2A6B7C')
    expect(normalizeAccentColor('#fff')).toBe(DEFAULT_ACCENT_COLOR)
    expect(normalizeAccentColor('red')).toBe(DEFAULT_ACCENT_COLOR)
    expect(normalizeAccentColor(undefined)).toBe(DEFAULT_ACCENT_COLOR)
  })

  it('offers six distinct accessible starting presets', () => {
    expect(ACCENT_PRESETS).toHaveLength(6)
    expect(new Set(ACCENT_PRESETS.map((preset) => preset.value)).size).toBe(6)
  })

  it('chooses readable foreground text for very light and dark colors', () => {
    expect(readableForeground('#FFF200')).toBe('#102019')
    expect(readableForeground('#172A22')).toBe('#FFFFFF')
  })

  it.each(['light', 'dark'] as const)('derives contrast-safe %s tokens while preserving the chosen color', (mode) => {
    const tokens = deriveAccentTokens('#FFF200', mode)
    const ground = mode === 'dark' ? '#101914' : '#F4F5F2'
    expect(tokens.accent).toBe('#FFF200')
    expect(tokens.accentStrong).toBe('#FFF200')
    expect(contrastRatio(tokens.accentStrong, tokens.accentContrast)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(tokens.accentInk, ground)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(tokens.accentSoftInk, tokens.accentSoft)).toBeGreaterThanOrEqual(4.5)
  })

  it.each(ACCENT_PRESETS)('keeps the $name hero action readable in light and dark modes', ({ value }) => {
    for (const mode of ['light', 'dark'] as const) {
      const tokens = deriveAccentTokens(value, mode)
      expect(contrastRatio(tokens.accentStrong, tokens.accentContrast)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('mixes colors without accepting out-of-range amounts', () => {
    expect(mixColors('#000000', '#FFFFFF', 0.5)).toBe('#808080')
    expect(mixColors('#000000', '#FFFFFF', 2)).toBe('#FFFFFF')
  })
})
