# Decisions

## D1 — Clients write tables under RLS; triggers keep the books (differs from vadem-quiz)

The quiz routes every write through security-definer functions because players are anonymous and
must not see each other's secrets. Here both people are authenticated members who may see and
change everything in their household, so plain table writes under RLS are enough and simpler.
Consistency that must hold whatever the client sends lives in triggers: an income cannot be
distributed beyond its amount (the income row is locked while checking), an allocation's source
currency must match, a same-currency allocation has equal sides, an envelope's currency is fixed
once money moved through it. Only membership changes go through functions (`create_household`,
`create_invite`, `accept_invite`). Direct, idempotent writes with client-generated ids also suit the
planned offline queue.

## D2 — One table for distributions and transfers

`allocations` is "money entering an envelope", from an income (`income_id`) or from another
envelope (`from_envelope_id`); exactly one is set. Balances are a view: allocations in − allocations
out − expenses. Deleting an income cascades to its distributions, so the books stay consistent.

## D3 — Multiple currencies: each envelope has one, conversions record the rate paid

Envelopes and incomes carry a currency. An allocation across currencies stores both sides
(`amount_from` in the source currency, `amount_to` in the envelope's), so the actual bank rate is
kept, not the official one. Template fixed sums are in the household's base currency; a template
puts fixed sums first, then percentages of what is left after them.

## D4 — NBU rates are read by the browser (differs from the plan)

The plan had an Edge Function and a rates table. The NBU API answers with
`access-control-allow-origin: *`, so the client fetches it directly and caches it in localStorage for
the day. Rates only convert sums for display and suggest a rate in forms; stored money never
depends on them. No function, no table, nothing to schedule.

## D5 — Realtime reloads a snapshot instead of patching rows

On any change in the household's tables (the other person's write, or one's own) the ledger reloads
the recent picture: envelopes with balances, a year of incomes, allocations and expenses, templates,
and every income still not fully distributed. A family's year is small, and one consistent snapshot
avoids recomputing balances client-side. Several row events within 250 ms cause one reload.

## D6 — Password sign-in exists only locally

Production signs in with Google only. The local Supabase stack has no Google OAuth client, so
`environment.ts` enables a password form (it signs up on first use). The production environment file
turns it off; the cloud project should also disable e-mail sign-ups.

## D7 — One household per person

`household_members.user_id` is unique: the app opens straight into the person's budget, and the
invite flow refuses someone who already has one. Several budgets per account can come later.

## D8 — Tips are pure rules with numbers, worded by the UI

`entities/ledger/lib/tips.ts` returns typed findings (overspent envelope and a donor that can cover
it, an envelope 30% above its usual month, last month's
savings rate below 10% or from 20%, emergency fund under 3 months of spending, goal pace, goal
reached, no savings envelope). The tips panel words them per language and links the step that fixes
each, three at a time. Undistributed money is not a tip: the overview already has a panel for it. An
envelope in the red gets one tip, not a second about its usual month. Unit-tested without Angular.

## D9 — Bundle budget raised to 800 kB

The initial bundle is ~750 kB raw / ~160 kB transferred: Angular, supabase-js (auth is needed before
the first route) and Vadem's full stylesheet. Acceptable for an installed PWA; pages are lazy.

## D10 — Accent colour

The first accent was a coin's copper (`--vd-hue-accent: 55`). Replaced by Vadem's Forest: D23.
Since Vadem 0.10 buttons are ink by default, so `data-primary="accent"` on `<html>` keeps the main
action in the accent.

## D11 — Accounts beside envelopes, not instead of them

Envelopes say what money is for; accounts (cash, debit card, credit card, deposit) say where it
lies. An income may name the account it landed on, an expense the account it was paid from, and
`account_transfers` move money between accounts (keeping both sides across currencies, like
envelope transfers). `account_id` is optional everywhere: a household that does not keep accounts
loses nothing, and older entries stay valid. A balance is `opening_balance` + incomes − expenses ±
transfers (`account_balances` view); a credit card goes below zero and shows what is left of its
limit. Every account is shared; `owner_id` only labels whose it is. Accounts are archived, never
deleted, because entries point at them. The accounts page compares the total on accounts with the
total in envelopes plus undistributed money and names the gap instead of forcing the two to agree.
On a phone accounts open from "Ще" (D19) and from the overview's accounts card.

## D12 — Smooth pages within reduced motion

Pages change in two beats: the old page fades out (100 ms) through a named view transition
on the content area (the sidebar and tab bar stay put), then the new page
rises in as a whole (220 ms). Blocks and list items have no entrance of their own: a stagger made every
navigation take over a second. The new snapshot itself is not animated, so the two pages never cross-fade
over each other (which looked like ghosting). Everything sits inside
`prefers-reduced-motion: no-preference`; with reduced motion the page swaps at once. Date fields use Vadem's date picker for one look on every
platform.

## D13 — The install card knows the platform

`installMode()` picks the way to install: the browser's prompt where it exists (Chromium), the
Share → "Add to Home Screen" steps on iPhone and iPad, the browser menu on other phones, and "open
in the browser" inside in-app browsers (Telegram, Instagram…), which cannot install at all. The
overview shows it until dismissed; Settings always shows it while the app is not installed.

## D14 — The assistant: Gemini in an Edge Function, proposals only

The assistant runs as the Supabase Edge Function `assistant`, which calls the Gemini API
(`@google/genai`) with the key in the `GEMINI_API_KEY` secret; the model is `GEMINI_MODEL`
(default `gemini-4-hydrogen`). The function builds its Supabase client from the caller's token,
so the model reads only what RLS lets that person read. Its tools read the budget (state, a
period summary, entries) and _propose_ an expense, an income or a distribution; the function
validates a proposal (ids, currencies, what is left to distribute) and returns it, but never
writes. The app shows each proposal as a card and saves it through the ledger only after
"Confirm", so every database rule still applies and the entry names its real author. The function
is stateless: the client sends the conversation back each time (trimmed), and notes on what was
confirmed or dismissed ride along with the next message. Budget data goes to Google; the chat
says so. The prompt keeps it to money: the budget and personal finance (budgeting, saving, debts, how to set up envelopes); other topics get a short polite refusal. This is an instruction, not a hard filter. `GEMINI_BASE_URL` exists only to point the SDK at a fake server in tests.

## D15 — The month plan is how the month's income was distributed

"План місяця" compares plan and fact without a separate plan to keep up: the plan is what the
incomes received that month gave each envelope, and the fact is what each envelope spent in the
month, both converted into the base currency. The plan's share is of the whole plan; what was spent is
a share of the envelope's own part, the same figure its bar shows. Transfers between
envelopes are not plan. Savings envelopes read "put aside" unless money was spent from them, and
spending from envelopes nothing was planned for shows as "outside the plan". Shown on
Reports only.

## D16 — Reports cover a period, chosen by preset or by dates

Reports show any span of days: one tap for this month, last month, this quarter or this year,
or "Свій період" with Vadem's date range picker. The arrows step a preset by its own length
(month, quarter, year) and stop at today; a custom span has no arrows. Totals, the plan (D15)
and the rings count the period; the trend stays monthly, covering the period's months and at
least the last six. Report functions take a `Period` (`{ from, to }`, both included).

## D17 — Recurring payments remind; a person records them

A recurring payment (rent, a subscription, a salary) is a schedule, not an entry: weekly, monthly
or yearly from its start date, with the next unsettled occurrence in `next_due`. On the due day,
and three days before, the overview shows it with "Записати" and "Пропустити". Nothing is
written on its own: the sum is often different this time (utilities), and an entry that appears
by itself in a shared budget surprises the other person. Recording goes through
`record_recurring`, which locks the row and checks that the occurrence is still the one due, so
two people cannot record it twice; it writes an ordinary expense or income under the caller's
name; an income then waits to be distributed like any other. A monthly payment on the 31st
falls on the last day of shorter months and returns to the 31st; changing the date or the
frequency starts the schedule over from the new date. Deleting a payment keeps what it recorded.

## D18 — Push notifications go through one Edge Function

Each device turns notifications on in Settings; its Web Push subscription is a row in
`push_subscriptions` with the topics it wants (due recurring payments, an envelope going into
the red, the partner's income) and its language. Only the person sees and removes their own
devices, and signing out removes the current one. The database decides _when_: an `after insert`
trigger on expenses and incomes, and a pg_cron job at 06:00 and 07:00 UTC, post to the `notify`
function through pg_net with a shared secret; its address and the secret live in Vault
(`notify_url`, `notify_secret`), so without them (locally, in tests) nothing is sent. The
function decides _what_: it reads with the service role, notifies about an expense only when it
took the envelope below zero, never tells people about their own entries, and sends the morning
reminder only when it is 9:00 in Kyiv, which makes one of the two cron runs a no-op whatever
the daylight saving time. It encrypts and signs with `web-push` (`generateRequestDetails`) and
sends with `fetch`; subscriptions the push service has dropped (404/410) are deleted. Payloads
use Angular's service worker format, so a tap opens the right page without custom worker code.
Secrets: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `NOTIFY_SECRET`; the public key is also in
`environment*.ts`. On an iPhone pushes work only once the app is on the home screen.

## D19 — The overview is for today; everything else has a place of its own

The overview keeps what is acted on: totals, money to distribute, due payments, three tips,
envelopes, the last eight entries and accounts. The plan and the rings live on Reports. All
entries of the year are on `/entries`, with a search over envelopes, notes, sources and sums; it works on
the snapshot already loaded (D5), so it needs no query of its own. The phone tab bar shows overview,
income, "+", reports and "Ще", a menu with every remaining section, so nothing depends on a
link somewhere on the overview.

## D20 — Entries are corrected in the dialog that made them

An expense or an income opens in its own dialog, filled in; either partner may correct it, and the
author stays the one who recorded it. The database already had the rules: an income cannot go below
what was distributed from it, and its currency is fixed from then on; the dialog says so before
sending. Transfers and distributions are only deleted and made again. The form is filled once per
opening: a live reload must not undo what is being typed. Leaving a distribution with sums typed by
hand asks first; sums a template filled in are not worth a question.

## D21 — The overview answers "what can I spend" first; the accent only marks actions

The large figure is what spending envelopes hold; savings are named beside it, because a sum that
includes them invites spending them. Everything waiting for a person is one list, "Потребує
уваги", each row with its one step: money to distribute, envelopes in the red, recurring payments.
Tips keep only what is worth thinking over, so an overspent envelope is no longer a tip, and both
lists disappear when empty. On a phone the envelopes come before tips. Envelopes are rows, not
cards: a row says what is left, how much of what this month's income gave has been spent (D15's
plan, in the envelope's own currency), or how far a goal has come. Money carried over from earlier
months is in the balance and not in the plan, so the bar turns red for a negative balance, not for
going past the plan.

Colours: neutrals are nearly grey and the page lighter, so the accent is left to actions and the
current section. Bars are ink, red when there is trouble. Red is for a minus or a missed date,
green for money coming in; filled warning panels are gone from the overview. An envelope's own hue stays in its icon and in the ring on Reports.

## D22 — A distribution line is one row; "the rest" belongs to the line in hand

On a phone a line is the envelope with its sum beside it. "Решту сюди" shows only in the line last
worked on: in every line it was seven equal buttons for one rare step. The line is remembered
instead of styled by `:focus-within`, because Safari moves the focus away before the click arrives
and the button would vanish under the finger. The bar at the bottom covers the list, so on a phone
it keeps to what is left and saving; clearing sits by the template.

## D23 — Forest, the library's own palette, instead of copper

The owner chose it after seeing both on the real overview. The app sets no hue or chroma knobs and
follows Vadem's defaults; only the page background differs (D21). The coin in the favicon, the
PWA icons and the notification icon is the same green (`#347848`, the light theme's action
colour). Income is green too, but the success hue is mint, and a sum always has its sign.

## D24 — Motion only where something would jump

Three places besides page changes (D12). A settled row of "Потребує уваги" closes up in 200 ms, so
the next button does not move under the finger; its height is animated from script, because CSS
cannot animate from `auto` in Safari yet. A row that arrives in "Останні записи" fades in, but not
the rows there on opening, and not in "Записи", where a filter would set them off while typing.
"Дохід повністю розподілено" grows in with the page's own timing. Sums never count up: they are
read, not watched. Under reduced motion everything is immediate.

## D25 — Lists of one kind are rows in one card

Incomes, recurring payments and transfers follow the overview (D21): a card per list, lines between
rows, the name with details under it, then the sum and one action. The look is `.kp-rows` in
`styles.scss`, not a component: it is page layout, and each page keeps its own markup. Being
distributed is a word among an income's details, not a badge, since nearly every income is; only
the sum still waiting is coloured. A transfer between currencies puts the second sum under the
first, because side by side they leave no room for the names on a phone.

## D26 — The demo is the same app on books in memory

A visitor cannot judge an app that starts with "Sign in with Google", so the login page offers a
demo. It replaces only `SUPABASE`: `app/demo` answers the app's queries from invented tables, and
every page, rule of the interface and reload works as usual. Anonymous Supabase accounts were the
other way: they need a setting in the cloud project, fill the real database with visitors' rows
and need cleaning. The price is a small copy of the database's rules (balances, over-distribution,
locked currency, due dates), so a new kind of query or rule has to be added there too.

The mark is in sessionStorage: one tab is a demo, a real session in the browser is not touched.
The assistant, invites and notifications need the server and say so. The demo's code is a separate
chunk; the button, the notice and the switch add 5 kB to the first load, so the budget's warning
moved from 800 to 820 kB.
