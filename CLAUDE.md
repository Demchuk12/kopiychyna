# Kopiychyna

A family budget for two in envelopes: income is distributed into spending and savings envelopes,
expenses come out of them, accounts (cash, cards, deposits) show where the money lies, rule-based
tips point at problems. Angular 22 + `@vadem/ui`, Supabase (Postgres + RLS, Auth with Google,
Realtime), Vercel, installable PWA. No own server.
Original plan: `docs/PLAN.md`. Reasons for choices: `DECISIONS.md`.

## Working agreement

- Talk to the owner in **Ukrainian**. Code, comments, commits, docs: **English**. UI text:
  Ukrainian and English, in the slice's `i18n/messages.ts`, never in a template or component.
- Ask before adding a dependency, feature or abstraction that was not requested.
- A missing UI component goes into `vadem-ui-angular` (sibling folder), not into this app. App code
  composes Vadem components; styles are page layout on `--vd-*` tokens with logical properties only.
- Components keep `<name>.ts`, `<name>.html` and `<name>.scss` apart. No `.scss` for a component
  without styles.
- Record non-obvious choices in `DECISIONS.md`.

## Layout

Feature-Sliced Design, enforced by `no-restricted-imports` in `eslint.config.js`: a layer imports only
from layers below it, and from a slice only through its `index.ts`.

```
src/app/        bootstrap, routes, guards, main layout (sidebar / phone tab bar + "+" button)
src/app/demo/   the demo: Supabase replaced by invented books in memory; a new query, table or
                database rule the app uses goes there too (D26)
src/pages/      login, welcome (create or join, also /join/:code), home, envelope, entries,
                incomes, distribute, accounts, recurring, assistant, reports, settings
src/widgets/    overview-summary, attention-list, envelope-list, tips-panel, activity-list, month-breakdown, month-plan,
                accounts-overview
src/features/   sign-in, set-up-household, add-expense, add-income, distribute-income,
                transfer-money, edit-envelope, edit-template, invite-partner, delete-entry,
                app-settings, install-app, edit-account, transfer-between-accounts,
                ask-assistant, edit-recurring, settle-recurring, manage-notifications
src/entities/   session (auth + household membership), ledger (envelopes, incomes, allocations,
                expenses, templates, accounts, account transfers, recurring payments; live
                store; pure libs: distribution, tips, reports, plan, activity, recurring)
src/shared/     api (Supabase client, errors, NBU rates), i18n (texts, numbers, money), lib
supabase/       migrations, pgTAP tests, functions/assistant (Gemini, Deno),
                functions/notify (Web Push, called by triggers and pg_cron)
e2e/            Playwright: two people in one budget, money flows, assistant (mocked), axe
```

## Commands

`npm run db:start` (Docker; API on :55321, DB on :55322) · `npm start` (:4200) · `npm test` ·
`npm run lint` · `npm run db:test` · `npm run e2e` · `npm run db:reset` after changing a migration.

Locally there is no Google client: sign in with any e-mail and a password of 6+ characters; the
form creates the account (`environment.ts` → `passwordSignIn`).

## Hard rules

1. Money is `bigint` minor units next to an ISO currency code. Never floats in the database.
2. Every table has RLS: members of a household read and write its rows, nobody else anything.
   Money rows name their author (`created_by = auth.uid()` on insert).
3. Invariants live in the database (triggers), not only in the UI: no over-distributing an income,
   currencies must match, an envelope's currency is locked once money moved.
4. Database rules raise a short code; `shared/api/i18n/messages.ts` maps codes to text.
5. Add a pgTAP test with every rule or permission change.
6. Row ids are generated on the client (`crypto.randomUUID()`), so a future offline queue can resend
   writes safely.
