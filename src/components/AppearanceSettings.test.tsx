import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { AppSettings } from '../lib/types'

const mocks = vi.hoisted(() => ({ updateSettings: vi.fn() }))
vi.mock('../lib/repository', () => ({ updateSettings: mocks.updateSettings }))

import { AppearanceSettings } from './AppearanceSettings'

const settings: AppSettings = { id: 'profile', currency: 'USD', monthlyLimitMinor: 250000, onboardingComplete: true, theme: 'light', accentColor: '#255F4B', recentCategoryIds: [], updatedAt: '2026-10-27T12:00:00.000Z' }

describe('AppearanceSettings', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.updateSettings.mockResolvedValue(undefined) })

  it('offers accessible presets and saves a one-tap selection', async () => {
    const onChanged = vi.fn().mockResolvedValue(undefined)
    render(<AppearanceSettings settings={settings} onChanged={onChanged} />)

    expect(screen.getByRole('button', { name: 'Use Gentle green app color' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Light mode')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Dark' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'System' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /app color$/i })).toHaveLength(6)
    fireEvent.click(screen.getByRole('button', { name: 'Use Ocean app color' }))

    await waitFor(() => expect(mocks.updateSettings).toHaveBeenCalledWith({ accentColor: '#245B78' }))
    expect(onChanged).toHaveBeenCalled()
  })

  it('saves a native custom color and marks it selected when restored', async () => {
    const onChanged = vi.fn().mockResolvedValue(undefined)
    const { rerender } = render(<AppearanceSettings settings={settings} onChanged={onChanged} />)
    fireEvent.input(screen.getByLabelText('Choose a custom app color'), { target: { value: '#b45309' } })
    await waitFor(() => expect(mocks.updateSettings).toHaveBeenCalledWith({ accentColor: '#b45309' }))

    rerender(<AppearanceSettings settings={{ ...settings, accentColor: '#B45309' }} onChanged={onChanged} />)
    expect(screen.getByText('Custom').closest('label')).toHaveClass('active')
    expect(screen.getByText('#B45309')).toBeInTheDocument()
  })

  it('keeps light mode fixed and resets to Gentle green', async () => {
    const onChanged = vi.fn().mockResolvedValue(undefined)
    render(<AppearanceSettings settings={{ ...settings, accentColor: '#8A3F5D' }} onChanged={onChanged} />)

    fireEvent.click(screen.getByRole('button', { name: 'Reset to Gentle green' }))

    await waitFor(() => {
      expect(mocks.updateSettings).toHaveBeenCalledWith({ accentColor: '#255F4B' })
    })
    expect(mocks.updateSettings).not.toHaveBeenCalledWith(expect.objectContaining({ theme: expect.anything() }))
  })
})
