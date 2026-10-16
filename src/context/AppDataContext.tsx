import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { loadSnapshot, materializeDueRecurring, type AppSnapshot } from '../lib/repository'

interface AppDataValue extends AppSnapshot {
  loading: boolean
  refresh: () => Promise<void>
}

const initial: AppSnapshot = { categories: [], transactions: [], budgets: [], recurring: [] }
const AppDataContext = createContext<AppDataValue>({ ...initial, loading: true, refresh: async () => {} })

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<AppSnapshot>(initial)
  const [loading, setLoading] = useState(true)
  const refresh = useCallback(async () => {
    await materializeDueRecurring()
    const next = await loadSnapshot()
    setSnapshot(next)
    setLoading(false)
  }, [])
  useEffect(() => { void refresh() }, [refresh])
  const value = useMemo(() => ({ ...snapshot, loading, refresh }), [snapshot, loading, refresh])
  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
}

export function useAppData() { return useContext(AppDataContext) }
