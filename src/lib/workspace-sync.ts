// A reset must finish after pending sync writes and before another sync can start.
let pending: Promise<unknown> = Promise.resolve()
let resetting = false

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const result = pending.then(task)
  pending = result.catch(() => {})
  return result
}

export function runWorkspaceSync(task: () => Promise<void>): Promise<void> {
  if (resetting) return Promise.reject(new Error('Wait for the workspace reset to finish before syncing.'))
  return enqueue(task)
}

export async function runWorkspaceReset(task: () => Promise<void>): Promise<void> {
  if (resetting) throw new Error('A workspace reset is already in progress.')
  resetting = true
  try {
    await enqueue(task)
  } finally {
    resetting = false
  }
}
