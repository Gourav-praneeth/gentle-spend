export const DEFAULT_ACCENT_COLOR = '#255F4B'

export const ACCENT_PRESETS = [
  { name: 'Gentle green', value: DEFAULT_ACCENT_COLOR },
  { name: 'Ocean', value: '#245B78' },
  { name: 'Teal', value: '#176B67' },
  { name: 'Berry', value: '#8A3F5D' },
  { name: 'Amber', value: '#7A5518' },
  { name: 'Charcoal', value: '#3F4B46' },
] as const

const HEX_COLOR = /^#[0-9A-F]{6}$/

type Rgb = { r: number; g: number; b: number }
export type AccentMode = 'light' | 'dark'

export interface AccentTokens {
  accent: string
  accentInk: string
  accentContrast: string
  accentContrastMuted: string
  accentSoft: string
  accentSoftInk: string
  accentStrong: string
  accentRing: string
  themeColor: string
}

export function normalizeAccentColor(value: unknown): string {
  if (typeof value !== 'string') return DEFAULT_ACCENT_COLOR
  const normalized = value.trim().toUpperCase()
  return HEX_COLOR.test(normalized) ? normalized : DEFAULT_ACCENT_COLOR
}

function rgb(hex: string): Rgb {
  const value = normalizeAccentColor(hex).slice(1)
  return { r: Number.parseInt(value.slice(0, 2), 16), g: Number.parseInt(value.slice(2, 4), 16), b: Number.parseInt(value.slice(4, 6), 16) }
}

function hex({ r, g, b }: Rgb): string {
  const channel = (value: number) => Math.round(Math.max(0, Math.min(255, value))).toString(16).padStart(2, '0')
  return `#${channel(r)}${channel(g)}${channel(b)}`.toUpperCase()
}

export function mixColors(from: string, to: string, amount: number): string {
  const start = rgb(from)
  const end = rgb(to)
  const ratio = Math.max(0, Math.min(1, amount))
  return hex({ r: start.r + (end.r - start.r) * ratio, g: start.g + (end.g - start.g) * ratio, b: start.b + (end.b - start.b) * ratio })
}

function luminance(color: string): number {
  const linear = (value: number) => {
    const channel = value / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  }
  const value = rgb(color)
  return 0.2126 * linear(value.r) + 0.7152 * linear(value.g) + 0.0722 * linear(value.b)
}

export function contrastRatio(first: string, second: string): number {
  const brighter = Math.max(luminance(first), luminance(second))
  const darker = Math.min(luminance(first), luminance(second))
  return (brighter + 0.05) / (darker + 0.05)
}

export function readableForeground(background: string): '#102019' | '#FFFFFF' {
  return contrastRatio(background, '#102019') >= contrastRatio(background, '#FFFFFF') ? '#102019' : '#FFFFFF'
}

function contrastSafe(color: string, background: string, target: '#000000' | '#FFFFFF'): string {
  if (contrastRatio(color, background) >= 4.5) return normalizeAccentColor(color)
  for (let step = 1; step <= 20; step += 1) {
    const candidate = mixColors(color, target, step / 20)
    if (contrastRatio(candidate, background) >= 4.5) return candidate
  }
  return target
}

export function deriveAccentTokens(value: unknown, mode: AccentMode): AccentTokens {
  const accent = normalizeAccentColor(value)
  const ground = mode === 'dark' ? '#101914' : '#F4F5F2'
  const surface = mode === 'dark' ? '#16251F' : '#FBFCFA'
  const direction = mode === 'dark' ? '#FFFFFF' : '#000000'
  const accentContrast = readableForeground(accent)
  const accentSoft = mixColors(surface, accent, mode === 'dark' ? 0.22 : 0.14)
  const valueRgb = rgb(accent)
  return {
    accent,
    accentInk: contrastSafe(accent, ground, direction),
    accentContrast,
    accentContrastMuted: mixColors(accent, accentContrast, 0.76),
    accentSoft,
    accentSoftInk: contrastSafe(accent, accentSoft, direction),
    accentStrong: accent,
    accentRing: `rgba(${valueRgb.r}, ${valueRgb.g}, ${valueRgb.b}, 0.28)`,
    themeColor: accent,
  }
}

export function accentCssVariables(tokens: AccentTokens): Record<string, string> {
  return {
    '--accent': tokens.accent,
    '--accent-ink': tokens.accentInk,
    '--accent-contrast': tokens.accentContrast,
    '--accent-contrast-muted': tokens.accentContrastMuted,
    '--accent-soft': tokens.accentSoft,
    '--accent-soft-ink': tokens.accentSoftInk,
    '--accent-strong': tokens.accentStrong,
    '--accent-ring': tokens.accentRing,
  }
}
