import { render, screen } from '@testing-library/react'
import App from './App'

describe('app shell', () => {
  it('shows the primary calm-start experience', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /good morning/i })).toBeInTheDocument()
    expect(screen.getByText(/safe to spend/i)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /start setup/i })).toHaveLength(1)
  })
})
