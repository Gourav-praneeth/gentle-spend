import { pickLatest } from './sync'

describe('sync conflict resolution', () => {
  it('keeps the record with the newest update timestamp', () => {
    const local = { id: 'one', updatedAt: '2026-10-16T10:00:00.000Z', value: 'local' }
    const remote = { id: 'one', updatedAt: '2026-10-16T11:00:00.000Z', value: 'remote' }
    expect(pickLatest(local, remote).value).toBe('remote')
    expect(pickLatest(remote, local).value).toBe('remote')
  })
})
