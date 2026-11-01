import { fireEvent, render, screen, waitFor } from '@testing-library/react'

const mocks = vi.hoisted(() => ({ signInWithOAuth: vi.fn() }))

vi.mock('../lib/cloud-config', () => ({
  buildAuthRedirectUrl: (origin: string, baseUrl: string) => new URL(baseUrl, `${origin}/`).toString(),
  isCloudConfigured: true,
}))
vi.mock('../lib/supabase', () => ({
  supabase: { auth: { signInWithOAuth: mocks.signInWithOAuth } },
}))

import { Onboarding } from './Onboarding'

describe('onboarding account restore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.signInWithOAuth.mockResolvedValue({ error: null })
  })

  it('offers returning users a Google restore path', async () => {
    render(<Onboarding onComplete={vi.fn()} />)
    expect(screen.getByRole('progressbar', { name: 'Onboarding progress' })).toHaveAttribute('aria-valuenow', '1')
    fireEvent.click(screen.getByRole('button', { name: 'Restore with Google' }))

    await waitFor(() => expect(mocks.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'http://localhost:3000/' },
    }))
  })

  it('announces selected starting categories', () => {
    render(<Onboarding onComplete={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /continue/i }))
    fireEvent.change(screen.getByLabelText('Monthly spending plan'), { target: { value: '3000' } })
    fireEvent.click(screen.getByRole('button', { name: /continue/i }))

    const groceries = screen.getByRole('button', { name: 'Groceries' })
    expect(groceries).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(groceries)
    expect(groceries).toHaveAttribute('aria-pressed', 'false')
  })

  it('shows an OAuth launch error without hiding onboarding', async () => {
    mocks.signInWithOAuth.mockResolvedValue({ error: new Error('Provider unavailable') })
    render(<Onboarding onComplete={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'Restore with Google' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Provider unavailable')
    expect(screen.getByRole('heading', { name: /make spending feel lighter/i })).toBeVisible()
  })
})
