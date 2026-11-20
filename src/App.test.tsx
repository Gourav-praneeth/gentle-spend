import { render, screen } from '@testing-library/react'
import App from './App'
import { AppDataProvider } from './context/AppDataContext'
import { db } from './lib/db'

describe('app shell', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(async () => { await db.delete() })

  it('starts with lightweight onboarding', async () => {
    render(<AppDataProvider><App /></AppDataProvider>)
    expect(await screen.findByRole('heading', { name: /make spending feel lighter/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/primary currency/i)).toHaveValue('USD')
    expect(screen.getByRole('option', { name: /indian rupee/i })).toHaveValue('INR')
    expect(screen.getByRole('option', { name: /philippine peso/i })).toHaveValue('PHP')
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
  })
})
