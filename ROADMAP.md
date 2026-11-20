# GentleSpend Roadmap

This is the living source of truth for GentleSpend's product progress. Update it whenever a feature is proposed, accepted, implemented, validated, deferred, or removed.

Last updated: November 20, 2026

## Status legend

- ✅ Shipped: implemented, tested, committed, and available in the hosted app.
- 🧪 Validate: implemented, but still needs broader real-world or production validation.
- 🔜 Next: accepted for an upcoming implementation cycle.
- 💭 Discussed: captured for evaluation; scope and priority are not yet committed.
- 🧊 Deferred: intentionally outside the MVP.

## Product principles

- Keep daily expense entry calm, fast, and mobile-first.
- Show a clear monthly safe-to-spend amount without judgmental language.
- Work locally and offline without requiring an account.
- Keep Google sign-in optional and use it only for backup and cross-device sync.
- Use free hosting and free-tier services unless a paid service is explicitly approved.
- Store money in integer minor units and use one profile currency during the MVP.
- New workspaces start empty: no demo transactions, budgets, or recurring entries.
- Add tests with every feature, run the full quality suite, and make a focused Git commit only after checks pass.

## MVP progress

### Foundation and experience

- ✅ React, TypeScript, Vite, and responsive PWA foundation.
- ✅ Mobile bottom navigation and desktop sidebar navigation.
- ✅ Warm visual system, accessible touch targets, responsive layouts, and dark mode.
- ✅ WCAG AA dark-mode contrast for primary actions, recurring items, and their mobile controls.
- ✅ Accessibility pass for keyboard navigation, screen-reader semantics, reduced motion, WCAG A/AA scans, and 44px mobile touch targets.
- ✅ IndexedDB local persistence and offline app shell.
- ✅ Installable web manifest and service worker.
- ✅ Device-aware installation guidance and install prompt in Settings.
- ✅ Installed-app shortcuts and direct launch links for adding an expense or income.
- ✅ Empty first-use experience with no prefilled financial records.
- ✅ GitHub Pages deployment at <https://gourav-praneeth.github.io/gentle-spend/>.
- ✅ GitHub Actions build-and-deploy workflow.
- ✅ Playwright coverage at phone and desktop viewports.

### Onboarding and settings

- ✅ App currency selection for USD, INR, and Philippine peso (PHP), including safe relabeling of existing records without exchange-rate conversion.
- ✅ Starting monthly spending plan.
- ✅ Preferred starting category selection.
- ✅ Light-mode-only appearance while dark and system themes are temporarily disabled.
- ✅ Custom app colors with six accessible presets, a native color picker, immediate preview, offline persistence, and account sync.
- ✅ Category creation, renaming, archiving, and color/icon customization after onboarding.
- ✅ Safe typed-confirmation “start fresh” controls for local and synchronized data.
- ✅ Compact mobile-first Settings overview with Google identity, sync health, focused preference views, and clear data controls.

### Transactions and activity

- ✅ Expense and income creation.
- ✅ Amount, category, date, merchant/title, and optional note fields.
- ✅ Transaction editing and soft deletion with undo.
- ✅ Five-second undo window that dismisses automatically after transaction deletion.
- ✅ Activity history grouped by date.
- ✅ Search and transaction-type filters.
- ✅ Category, month-shortcut, and custom date-range filters.
- ✅ Recently used categories for faster entry.
- ✅ Device-local quick-add templates for frequently repeated expenses.
- ✅ Custom category creation, editing, archiving, and restoring.
- ✅ Guarded start-fresh controls for local and signed-in cloud data.
- ✅ Home-screen shortcuts and direct launch actions that open quick add as an expense or income.

### Budgets and dashboard

- ✅ Overall calendar-month spending plan.
- ✅ Safe-to-spend calculation based on the overall plan and current-month expenses.
- ✅ Current spending, income, and net cash flow summaries.
- ✅ Optional advisory category limits.
- ✅ Category progress and recent transaction summaries.

### Recurring transactions

- ✅ Weekly, monthly, and yearly recurring income or expenses.
- ✅ Start date, optional end date, pause, edit, and delete behavior.
- ✅ Deterministic, idempotent occurrence generation when the app opens.
- ✅ Missed-period and offline catch-up with month-end and leap-day schedule anchoring.
- ✅ Local-calendar generation across timezones, deterministic cross-device IDs, and legacy duplicate reconciliation.

### Insights and portability

- ✅ Six-month cash-flow comparison.
- ✅ Category spending breakdown.
- ✅ Budget-versus-actual progress.
- ✅ CSV export with transaction and recurrence information.
- ✅ User-selectable insight ranges for this month, 3, 6, or 12 months, plus custom dates.
- ✅ Equal-length previous-period comparisons, range-aware cash-flow/category reporting, and range-scoped CSV export.
- ✅ All-transactions CSV export from Data & privacy settings.

### Authentication and synchronization

- ✅ Optional Google authentication through Supabase.
- ✅ PKCE OAuth flow with the full GitHub Pages callback path.
- ✅ Anonymous local records retain their UUIDs when synchronized.
- ✅ Local workspaces are bound to their first connected account and cannot be uploaded into a different account.
- ✅ Per-user row-level security migration.
- ✅ Updated timestamps, deletion tombstones, and latest-write-wins conflict handling.
- ✅ Local, offline, syncing, synced, and failed states with manual and automatic reconnect retry.
- ✅ Integration coverage for anonymous migration, returning-account hydration, offline behavior, deletion tombstones, and account isolation.
- ✅ Hosted Google session recognition and manual production synchronization validated.
- ✅ Clean-device account restoration begins before onboarding, with a returning-user Google restore path, automated two-device round-trip coverage, and a successful production restore.
- ✅ Production sign-out, sign-in recovery, profile preferences, transactions, recurring rules, reload persistence, and duplicate prevention validated with Google and Supabase.
- ✅ Simultaneous multi-device edits use database-enforced latest-write-wins guards, canonical post-write reads, and automated two-device convergence coverage; all five production guards are installed and verified.
- 🧪 Expand automated coverage beyond the current mocked OAuth and two-device synchronization flows where a safe live-provider test account becomes available.

## Upcoming implementation order

1. Run a focused MVP usability cycle and use the findings to choose the first post-MVP feature.

## Deferred beyond MVP

- 🧊 Bank synchronization.
- 🧊 Receipt photos and OCR.
- 🧊 Multi-currency conversion and historical exchange rates.
- 🧊 Household or shared-budget collaboration.
- 🧊 Transfers, accounts, and reconciliation.
- 🧊 Savings goals.
- 🧊 Native iOS and Android apps.
- 🧊 Push notifications and reminders.
- 🧊 AI categorization.
- 🧊 Gamification.

## Hosting and infrastructure decisions

- ✅ Repository name: `gentle-spend`.
- ✅ Current host: GitHub Pages.
- ✅ Current backend: Supabase free tier for Google authentication and synchronized records.
- 💭 Vercel remains an optional future hosting move; the root-path build remains compatible.
- 🧊 No paid bank, OCR, financial-data, or AI API is part of the MVP.

## Decision log

- October 2026 — Selected **GentleSpend** as the product name and `gentle-spend` as the repository name.
- October 2026 — Chose a local-first PWA to support web, mobile, installation, and offline use from one codebase.
- October 2026 — Chose GitHub Pages for the initial free deployment, with Vercel left open for later.
- October 2026 — Added Playwright as the browser-level acceptance test tool for mobile and desktop flows.
- October 2026 — Added optional Supabase Google authentication, per-user row-level security, and synchronization.
- October 2026 — Switched OAuth to PKCE and corrected the production callback to include `/gentle-spend/`.
- October 2026 — Removed all demo-data entry points so new workspaces never begin with prefilled financial activity.
- October 2026 — Added account-bound sync safeguards, returning-account hydration tests, and automatic retry when connectivity returns.
- October 2026 — Confirmed the hosted app recognizes an existing Google session and completes a manual production sync.
- October 2026 — Added opt-in, device-local quick-add templates that prefill a transaction for confirmation.
- October 2026 — Added combined activity filters for category, type, search, month shortcuts, and custom date ranges.
- October 2026 — Added category management while preserving archived categories in transaction history.
- October 2026 — Added typed-confirmation data reset controls for this device or a signed-in synced workspace.
- October 2026 — Completed the Priority 1 responsive design audit with clean phone, tablet, and desktop measurements.
- October 2026 — Added local-first custom app colors with contrast-safe derived tokens while keeping financial red, green, amber, and category colors semantic.
- October 2026 — Reworked dark-mode action and recurring surfaces after mobile review, with automated 4.5:1 contrast checks.
- October 2026 — Completed the accessibility pass with skip navigation, focus management, selected-control semantics, labelled charts and progress, live sync announcements, reduced-motion coverage, and automated WCAG A/AA browser scans.
- October 2026 — Validated production clean-device restoration and sign-out/sign-in recovery with `gbhimava03@gmail.com`; synchronized settings, 44 transactions, and three recurring rules restored, while reloads generated no duplicates.
- November 2026 — Hardened recurring recovery across missed periods, month ends, leap years, timezone boundaries, paused rules, and concurrent offline devices.
- October 2026 — Added device-aware PWA installation guidance, installed-app expense and income shortcuts, and direct quick-entry launch URLs that preserve unrelated link parameters.
- November 2026 — Hardened multi-device synchronization with production database guards that reject stale upserts, canonical post-write reads, and automated simultaneous-edit, tombstone, and convergence coverage.
- November 2026 — Expanded Insights with selectable and custom reporting periods, honest prior-period comparisons, adaptive weekly/monthly charts, and CSV exports scoped to the visible range.
- November 2026 — Reorganized Settings around a compact account summary and focused mobile views, with Google-managed identity and a portable all-transactions export.

## Maintenance checklist

When work changes the product:

1. Move or add the feature in the appropriate status section.
2. Record meaningful scope or architecture decisions in the decision log.
3. Add or update tests with the implementation.
4. Run targeted tests, the complete unit suite, type checking, linting, the production build, and relevant Playwright flows.
5. Commit the feature and its roadmap update together with a focused conventional commit.

