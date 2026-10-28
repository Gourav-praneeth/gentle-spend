import type { SupabaseClient } from '@supabase/supabase-js'
import { db } from './db'

export async function clearLocalData() {
  await db.transaction('rw', [db.settings, db.categories, db.transactions, db.budgets, db.recurring, db.templates], async () => {
    await Promise.all([db.settings.clear(), db.categories.clear(), db.transactions.clear(), db.budgets.clear(), db.recurring.clear(), db.templates.clear()])
  })
}

export async function clearCloudData(client: SupabaseClient, userId: string) {
  for (const table of ['transactions', 'category_budgets', 'recurring_rules', 'categories'] as const) {
    const { error } = await client.from(table).delete().eq('user_id', userId)
    if (error) throw error
  }
  const { error } = await client.from('profiles').delete().eq('id', userId)
  if (error) throw error
}
