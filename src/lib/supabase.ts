import { createClient } from '@supabase/supabase-js'
import { buildAuthRedirectUrl, cloudConfig, isCloudConfigured, resolveSupabaseConfig } from './cloud-config'

export { buildAuthRedirectUrl, isCloudConfigured, resolveSupabaseConfig }

const { url, key } = cloudConfig

export const supabase = url && key ? createClient(url, key, {
  auth: {
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
    persistSession: true,
  },
}) : undefined
