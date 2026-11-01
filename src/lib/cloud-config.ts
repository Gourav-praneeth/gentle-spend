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

export function buildAuthRedirectUrl(origin: string, baseUrl: string) {
  return new URL(baseUrl, `${origin}/`).toString()
}

export const cloudConfig = resolveSupabaseConfig(import.meta.env as SupabaseEnvironment)
export const isCloudConfigured = Boolean(cloudConfig.url && cloudConfig.key)
