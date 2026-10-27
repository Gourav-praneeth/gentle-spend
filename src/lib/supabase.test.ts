import { describe, expect, it } from 'vitest'
import { buildAuthRedirectUrl, resolveSupabaseConfig } from './supabase'

describe('Supabase configuration', () => {
  it('uses the modern publishable key', () => {
    expect(resolveSupabaseConfig({
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example',
    })).toEqual({
      url: 'https://example.supabase.co',
      key: 'sb_publishable_example',
    })
  })

  it('keeps compatibility with legacy anonymous keys', () => {
    expect(resolveSupabaseConfig({
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'legacy-anon-key',
    }).key).toBe('legacy-anon-key')
  })

  it('prefers a publishable key when both are present', () => {
    expect(resolveSupabaseConfig({
      VITE_SUPABASE_PUBLISHABLE_KEY: 'publishable-key',
      VITE_SUPABASE_ANON_KEY: 'legacy-anon-key',
    }).key).toBe('publishable-key')
  })
})

describe('OAuth redirect URL', () => {
  it('keeps the GitHub Pages project path', () => {
    expect(buildAuthRedirectUrl('https://gourav-praneeth.github.io', '/gentle-spend/'))
      .toBe('https://gourav-praneeth.github.io/gentle-spend/')
  })

  it('uses the origin root for local development', () => {
    expect(buildAuthRedirectUrl('http://localhost:5173', '/'))
      .toBe('http://localhost:5173/')
  })
})
