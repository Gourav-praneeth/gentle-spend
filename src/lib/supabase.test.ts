import { describe, expect, it } from 'vitest'
import { resolveSupabaseConfig } from './supabase'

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
