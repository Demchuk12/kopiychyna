# Копійчина

Сімейний бюджет на двох у конвертах: дохід розкладається по конвертах витрат і відкладень, витрати
зменшують баланс конверта, поради підказують, де проблема. Працює в браузері на комп'ютері й
телефоні, встановлюється як застосунок (PWA), дані синхронізуються між обома людьми наживо.

Стек: Angular 22 + [`@vadem/ui`](../vadem-ui-angular), Supabase (Postgres, Auth, Realtime), Vercel.

## Локальний запуск

```sh
npm ci
npm run db:start      # Supabase у Docker: API :55321, БД :55322
npm start             # http://localhost:4200
```

Локально вхід через Google вимкнений: введіть будь-який email і пароль (від 6 символів) — акаунт
створиться автоматично. Для другої людини відкрийте інше вікно в режимі інкогніто.

## Перевірки

```sh
npm run lint
npm test              # unit (vitest)
npm run db:test       # правила бази (pgTAP)
npx playwright install chromium   # один раз
npm run e2e           # двоє людей в одному бюджеті, гроші, доступність (axe)
```

## Розгортання (безкоштовні тарифи)

1. **Supabase**: створіть проєкт, застосуйте міграції: `npx supabase link --project-ref <ref>` і
   `npx supabase db push`.
2. **Google OAuth**: у Google Cloud Console створіть OAuth Client (Web). Authorized redirect URI:
   `https://<ref>.supabase.co/auth/v1/callback`. У Supabase → Authentication → Providers → Google
   вставте Client ID і Secret.
3. У Supabase → Authentication → URL Configuration: Site URL — адреса на Vercel, у Redirect URLs
   додайте `https://<ваш-домен>/**`. Вимкніть реєстрацію через email (лишається тільки Google).
4. Впишіть URL проєкту і publishable key у `src/environments/environment.prod.ts`.
5. **Vercel**: імпортуйте репозиторій; `vercel.json` уже налаштовує збірку і SPA-маршрути.

Безкоштовний проєкт Supabase засинає після тижня без запитів; при щоденному використанні цього не
станеться.

## Документи

- [CLAUDE.md](CLAUDE.md) — правила проєкту й структура коду
- [DECISIONS.md](DECISIONS.md) — чому зроблено саме так
- [docs/PLAN.md](docs/PLAN.md) — початковий план MVP
