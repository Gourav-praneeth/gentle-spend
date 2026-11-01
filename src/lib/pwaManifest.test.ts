import { describe, expect, it } from 'vitest'
import { createPwaManifest } from './pwaManifest'

describe('createPwaManifest', () => {
  it('creates expense and income shortcuts within the configured base path', () => {
    const manifest = createPwaManifest('/gentle-spend/')

    expect(manifest.start_url).toBe('/gentle-spend/')
    expect(manifest.scope).toBe('/gentle-spend/')
    expect(manifest.shortcuts).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'Add expense', url: '/gentle-spend/?action=add-expense' }),
      expect.objectContaining({ name: 'Add income', url: '/gentle-spend/?action=add-income' }),
    ]))
  })
})
