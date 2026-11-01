export function createPwaManifest(base: string) {
  return {
    name: 'GentleSpend',
    short_name: 'GentleSpend',
    description: 'A calm, private expense tracker.',
    theme_color: '#f7f5f0',
    background_color: '#f7f5f0',
    display: 'standalone' as const,
    start_url: base,
    scope: base,
    icons: [{ src: `${base}icon.svg`, sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' as const }],
    shortcuts: [
      { name: 'Add expense', short_name: 'Expense', description: 'Record a new expense', url: `${base}?action=add-expense`, icons: [{ src: `${base}icon.svg`, sizes: 'any', type: 'image/svg+xml' }] },
      { name: 'Add income', short_name: 'Income', description: 'Record new income', url: `${base}?action=add-income`, icons: [{ src: `${base}icon.svg`, sizes: 'any', type: 'image/svg+xml' }] },
    ],
  }
}
