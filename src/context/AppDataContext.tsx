import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { loadSnapshot, materializeDueRecurring, type AppSnapshot } from '../lib/repository'
import { isCloudConfigured } from '../lib/cloud-config'

interface AppDataValue extends AppSnapshot {
  loading: boolean
  refresh: () => Promise<void>
}

const initial: AppSnapshot = { categories: [], transactions: [], budgets: [], recurring: [], templates: [] }
const AppDataContext = createContext<AppDataValue>({ ...initial, loading: true, refresh: async () => {} })

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<AppSnapshot>(initial)
  const [loading, setLoading] = useState(true)
  const hydration = useRef<Promise<void> | null>(null)
  const readLocal = useCallback(async () => {
    await materializeDueRecurring()
    return loadSnapshot()
  }, [])
  const showSnapshot = useCallback((next: AppSnapshot) => {
    setSnapshot(next)
    setLoading(false)
  }, [])
  const refresh = useCallback(async () => showSnapshot(await readLocal()), [readLocal, showSnapshot])
  const hydrate = useCallback(async () => {
    if (hydration.current) return hydration.current
    const pending = (async () => {
      const local = await readLocal()
      const canOpenLocally = Boolean(local.settings?.onboardingComplete)
      if (canOpenLocally) showSnapshot(local)
      let syncStarted = false
      try {
        if (isCloudConfigured && navigator.onLine) {
          const [{ supabase }, { syncAll }] = await Promise.all([import('../lib/supabase'), import('../lib/sync')])
          if (!supabase) return
          const { data, error } = await supabase.auth.getSession()
          if (error) throw error
          if (data.session?.user) {
            syncStarted = true
            await syncAll(data.session.user)
          }
        }
      } catch (error) {
        console.warn('Cloud restore was unavailable; continuing with local data.', error)
      } finally {
        if (syncStarted) await refresh()
        else if (!canOpenLocally) showSnapshot(local)
      }
    })()
    hydration.current = pending
    try { await pending } finally { hydration.current = null }
  }, [readLocal, refresh, showSnapshot])
  useEffect(() => {
    void hydrate()
    window.addEventListener('online', hydrate)
    return () => window.removeEventListener('online', hydrate)
  }, [hydrate])
  const value = useMemo(() => ({ ...snapshot, loading, refresh }), [snapshot, loading, refresh])
  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAppData() { return useContext(AppDataContext) }
