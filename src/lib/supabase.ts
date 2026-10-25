import { createClient } from '@supabase/supabase-js'

type SupabaseEnvironment = {
  VITE_SUPABASE_URL?: string
  VITE_SUPABASE_PUBLISHABLE_KEY?: string
  VITE_SUPABASE_ANON_KEY?: string
}

export function resolveSupabaseConfig(environment: SupabaseEnvironment) {
  return {
    url: environment.VITE_SUPABASE_URL,
    key: environment.VITE_SUPABASE_PUBLISHABLE_KEY ?? environment.VITE_SUPABASE_ANON_KEY,
  }
}

const { url, key } = resolveSupabaseConfig(import.meta.env as SupabaseEnvironment)

export const supabase = url && key ? createClient(url, key) : undefined
export const isCloudConfigured = Boolean(supabase)
