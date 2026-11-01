import { Check, Moon, Palette, Sun } from 'lucide-react'
import { ACCENT_PRESETS, DEFAULT_ACCENT_COLOR, normalizeAccentColor, readableForeground } from '../lib/accent'
import { updateSettings } from '../lib/repository'
import type { AppSettings } from '../lib/types'

export function AppearanceSettings({ settings, onChanged }: { settings: AppSettings; onChanged: () => Promise<void> }) {
  const selected = normalizeAccentColor(settings.accentColor)
  const isPreset = ACCENT_PRESETS.some((preset) => preset.value === selected)

  async function save(changes: Partial<AppSettings>) {
    await updateSettings(changes)
    await onChanged()
  }

  return <article className="settings-card appearance-card">
    <div className="settings-heading">
      <span className="mini-icon">{settings.theme === 'dark' ? <Moon /> : settings.theme === 'light' ? <Sun /> : <Palette />}</span>
      <div><h2>Appearance</h2><p>Make GentleSpend feel like yours.</p></div>
    </div>
    <div className="appearance-section">
      <div className="appearance-label"><strong>Theme</strong><span>Use your device setting or choose one.</span></div>
      <div className="theme-options" aria-label="Theme preference" role="group">{(['system', 'light', 'dark'] as const).map((theme) => <button aria-pressed={settings.theme === theme} className={settings.theme === theme ? 'active' : ''} key={theme} onClick={() => void save({ theme })} type="button">{theme[0].toUpperCase() + theme.slice(1)}</button>)}</div>
    </div>
    <div className="appearance-section accent-section">
      <div className="appearance-label"><strong>App color</strong><span>Updates buttons, highlights, and focus states.</span></div>
      <div className="accent-options" role="group" aria-label="App color presets">
        {ACCENT_PRESETS.map((preset) => {
          const active = selected === preset.value
          return <button aria-label={`Use ${preset.name} app color`} aria-pressed={active} className={`accent-choice${active ? ' active' : ''}`} key={preset.value} onClick={() => void save({ accentColor: preset.value })} type="button">
            <span className="accent-swatch" style={{ backgroundColor: preset.value, color: readableForeground(preset.value) }}>{active && <Check aria-hidden="true" size={17} strokeWidth={3} />}</span>
            <span>{preset.name}</span>
          </button>
        })}
        <label className={`accent-choice custom-accent${!isPreset ? ' active' : ''}`}>
          <span className="accent-swatch custom-swatch" style={{ backgroundColor: selected }}><input aria-label="Choose a custom app color" onInput={(event) => void save({ accentColor: event.currentTarget.value })} type="color" value={selected} /></span>
          <span>Custom</span>
        </label>
      </div>
      <div className="accent-footer"><span className="accent-value">{selected}</span><button className="text-button" disabled={selected === DEFAULT_ACCENT_COLOR} onClick={() => void save({ accentColor: DEFAULT_ACCENT_COLOR })} type="button">Reset to Gentle green</button></div>
    </div>
  </article>
}
