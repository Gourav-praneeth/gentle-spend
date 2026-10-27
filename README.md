# GentleSpend

A calm, local-first expense tracker for the web and mobile home screen. GentleSpend works without an account, remains usable offline, and can optionally sync through a user's Google account.

See the [product roadmap](ROADMAP.md) for shipped features, upcoming work, discussed ideas, and deferred scope.

## Features

- Fast expense and income entry with editable history, search, filters, soft-delete, and undo
- Overall monthly plan, safe-to-spend, and optional category guardrails
- Weekly, monthly, and yearly recurring transactions generated idempotently on app open
- Six-month cash-flow insights, category breakdowns, and portable CSV export
- Installable responsive PWA with IndexedDB persistence, dark mode, and offline app shell
- Optional Google authentication and Supabase sync with row-level security

## Run locally

Requirements: Node.js 22 or 24 LTS and npm.

```bash
npm install
npm run dev
```

No cloud credentials are needed for local-only use. To enable sync, copy `.env.example` to `.env.local`, add the Supabase project URL and publishable key, run [`supabase/migrations/001_initial.sql`](supabase/migrations/001_initial.sql) in the Supabase SQL editor, and enable Google under Authentication → Providers.

Under Supabase Authentication → URL Configuration, use `https://gourav-praneeth.github.io/gentle-spend/` for the production Site URL and add the same exact URL to Redirect URLs. For local development, also allow `http://localhost:5173/**`. OAuth uses PKCE and returns to the base path configured by Vite, so future Vercel deployments can use their own root URL without a code change.

Only the publishable browser key belongs in the client. Never expose a Supabase secret or service-role key.

## Quality checks

```bash
npm test
npm run typecheck
npm run lint
npm run build
npm run test:e2e
```

Unit and integration tests cover money arithmetic, budgets, local persistence, recurring dates, CSV escaping, and synchronization conflicts. Playwright verifies onboarding, transaction entry, and responsive navigation on phone and desktop profiles.

## Deploy for free

Create a Cloudflare Pages project from this repository using `npm run build` and `dist` as the output directory. Add the two `VITE_SUPABASE_*` environment variables only if cloud sync is enabled. The included `_redirects` file supports client-side navigation, while the generated service worker and manifest provide installation and offline loading.

The included GitHub Actions workflow also deploys `main` to GitHub Pages. It builds with `/gentle-spend/` as the base path while local development and future hosts such as Vercel continue to use `/`. Add the optional Supabase values as GitHub Actions repository variables named `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.

Free-tier quotas and provider terms can change. Review Cloudflare Pages and Supabase usage before a public launch and add monitoring before scaling beyond an MVP.

## Data model and privacy

Money is stored as integer minor units. IndexedDB is the immediate source for the UI. Cloud records use UUIDs generated on-device, per-user RLS policies, update timestamps, tombstones, and latest-write-wins conflict handling. GentleSpend never stores bank credentials, card data, or OAuth access tokens in application tables.
