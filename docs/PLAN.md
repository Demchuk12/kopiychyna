# Kopiychyna — план MVP

## Context
Сімейний менеджер фінансів для двох (я + дружина). Дохід розкладаємо по **конвертах**
(витрати й відкладення), витрати зменшують баланс конверта, застосунок дає поради.
Обов'язково: вхід, спільна база з синхронізацією між двома людьми, однаково зручно на
телефоні й комп'ютері. Офлайн-введення — не в MVP, але архітектура має його дозволити.

Рішення, ухвалені з власником:
- Модель: конверти (розподіл доходу сумою або % за шаблоном).
- Усе спільне: одне домогосподарство, у записів лише `created_by`.
- Кілька валют (UAH базова + USD/EUR тощо).
- Вхід через Google.

## Стек (повторює перевірений `../vadem-quiz`)
- **Angular 22** + **`@vadem/ui`** (npm, ^0.5.0). Компоненти, яких бракує, додаються в
  `../vadem-ui-angular`, не в цей застосунок. Потрібні вже є: `chart`, `stat`, `table`,
  `number-input`, `date-range-picker`, `progress`, `segmented`, `select`, `dialog`, `toast`,
  `sidebar`, `navigation-list`, `empty-state`, `field`, `color-picker`.
- **Supabase (free)**: Postgres + RLS, Auth (Google), Realtime (зміни дружини з'являються
  одразу), одна Edge Function для курсів валют.
- **Vercel (free)**: хостинг SPA (як `vadem-quiz/vercel.json`).
- **PWA** через `@angular/service-worker` — встановлюється на телефон як застосунок
  (як `vadem-quiz/ngsw-config.json`; кешуємо лише оболонку, не дані).
- Тести: vitest, pgTAP (`supabase test db`), Playwright + axe. Lint з FSD-обмеженнями.

Скопіювати з `vadem-quiz` як основу: `angular.json`, `eslint.config.js` (FSD
`no-restricted-imports`), `tsconfig*`, `playwright.config.ts`, `ngsw-config.json`,
`vercel.json`, npm-скрипти `db:*`, `shared/api` (клієнт Supabase), `shared/i18n`,
`shared/lib/theme`, `src/app/app-updates.ts`, CLAUDE.md-правила роботи (адаптувати).

## Структура (Feature-Sliced Design, як у квізі)
```
src/app/        bootstrap, routes, auth guard, providers
src/pages/      login, onboarding, dashboard, envelope, incomes, expenses, reports, settings
src/widgets/    envelope-grid, unallocated-banner, tips-panel, quick-expense-sheet, month-chart
src/features/   sign-in, create-household, join-by-invite, add-income, distribute-income,
                add-expense, transfer-between-envelopes, edit-envelope, edit-template
src/entities/   household, envelope, income, expense, rate
src/shared/     api (supabase, money), i18n (uk/en), lib (theme, format-money)
supabase/       migrations, tests (pgTAP), functions/sync-rates
```

## Модель даних (Postgres)
Гроші — `bigint` у копійках/центах + `currency char(3)`. Усі `id` — `uuid`, генеруються
**на клієнті** (підготовка до офлайн-черги: повторна відправка = ідемпотентний upsert).

- `households(id, name, base_currency default 'UAH')`
- `household_members(household_id, user_id, display_name, role)`
- `household_invites(code, household_id, expires_at, used_by)` — дружина приєднується за посиланням.
- `envelopes(id, household_id, name, kind 'spending'|'saving', currency, icon, color,
   target_amount?, target_date?, sort, archived_at?)`
- `distribution_templates(id, household_id, name)` +
  `template_items(template_id, envelope_id, percent? | fixed_amount?)`
- `incomes(id, household_id, amount, currency, received_on, source, note, created_by)`
- `allocations(id, household_id, income_id?, from_envelope_id?, to_envelope_id,
   amount_from, currency_from, amount_to, rate, created_by, created_at)` — і розподіл доходу,
   і переказ між конвертами; при різних валютах фіксуємо курс у записі.
- `expenses(id, household_id, envelope_id, amount, spent_on, note, created_by)` (валюта = валюта конверта)
- `exchange_rates(rate_date, currency, uah_per_unit)` — НБУ, щодня.
- View `envelope_balances` = вхідні allocations − вихідні − expenses.
- View `unallocated` по валютах = incomes − allocations з income_id.

**Доступ:** RLS на всіх таблицях: `is_household_member(household_id)` (security definer
функція). Клієнт пише в таблиці напряму (на відміну від квізу — тут немає секретів між
користувачами, а прямий upsert спрощує майбутню офлайн-синхронізацію). Складні дії через RPC:
`create_household`, `accept_invite`, `distribute_income(income_id, items[])` (атомарно,
перевіряє, що не розподілено більше, ніж є). Коди помилок → `shared/api/i18n/messages.ts`.

**Курси:** Edge Function `sync-rates` тягне НБУ API
(`bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json`), запуск щодня через
`pg_cron`. Звіти й «загальний капітал» перераховуються в базову валюту за курсом дня.

## Екрани MVP
1. **Login** — кнопка Google.
2. **Onboarding** — створити домогосподарство (+ стартовий набір конвертів: Продукти,
   Комуналка, Транспорт, Розваги, Подушка безпеки, Відпустка) або приєднатися за кодом.
3. **Dashboard** — «Нерозподілено: X ₴ / Y $» (банер з кнопкою «Розподілити»), сітка
   конвертів з балансом і `progress` (для saving — до цілі), панель порад, загальний капітал.
4. **Додати дохід → розподілити** — сума/валюта/джерело, потім розподіл за шаблоном або
   вручну; живий залишок «ще не розподілено».
5. **Швидка витрата** — велика кнопка «+» на мобільному: сума, конверт, нотатка, дата
   (сьогодні). Мета — запис за 5 секунд.
6. **Конверт** — історія руху, переказ в інший конверт, редагування.
7. **Звіти** — витрати по конвертах за місяць (`chart`), дохід vs витрати по місяцях,
   норма заощаджень.
8. **Налаштування** — конверти (порядок, архів), шаблони розподілу, учасники/запрошення,
   тема, мова.

Responsive: на телефоні нижня навігація + кнопка «+», на десктопі `sidebar`.

## Поради (MVP — правила, без AI)
Чисті функції в `entities/*/lib`, покриті unit-тестами:
- конверт пішов у мінус → запропонувати переказ із конверта з надлишком;
- гроші лежать нерозподілені > 3 днів;
- норма заощаджень за місяць < 10% (ціль 20%, правило 50/30/20);
- подушка безпеки < 3 місячних витрат;
- витрати в конверті на ≥ 30% більші за середнє попередніх 3 місяців;
- ціль накопичення: скільки відкладати на місяць, щоб встигнути до `target_date`.

## Етапи
0. Каркас: Angular-проєкт за зразком `vadem-quiz`, `@vadem/ui`, ESLint/FSD, Supabase local, CLAUDE.md, DECISIONS.md.
1. Auth (Google) + households + invites + RLS + pgTAP.
2. Конверти + шаблони.
3. Доходи + розподіл (RPC) + перекази.
4. Витрати + швидке введення + Realtime-підписки.
5. Dashboard, звіти, поради, курси НБУ.
6. PWA, деплой: Supabase cloud project + Google OAuth client, Vercel.

## Після MVP
- **Офлайн**: IndexedDB-черга (outbox) змін + кеш останнього стану; відправка при
  відновленні мережі (UUID з клієнта вже робить це безпечним). Альтернатива — PowerSync.
- Повторювані платежі (комуналка, підписки).
- Імпорт з Monobank (особистий API безкоштовний).
- AI-поради на основі місячної статистики.

## Перевірка
- `npm run db:test` — pgTAP: чужий користувач не бачить/не змінює дані домогосподарства;
  `distribute_income` не дає розподілити більше за дохід; баланси у view правильні.
- `npm test` — unit-тести порад, форматування грошей, конвертації валют.
- `npm run e2e` — Playwright: два браузерні контексти (я і дружина) в одному
  домогосподарстві; дохід → розподіл → витрата → баланс оновився в другого через Realtime;
  мобільний viewport (швидка витрата) + axe.
- Ручна перевірка: встановити PWA на телефон з Vercel-адреси, увійти Google, додати витрату.
