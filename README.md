# Копійчина

Сімейний бюджет на двох у конвертах: дохід розкладається по конвертах витрат і відкладень, витрати
зменшують баланс конверта, поради підказують, де проблема. Працює в браузері на комп'ютері й
телефоні, встановлюється як застосунок (PWA), дані синхронізуються між обома людьми наживо.

Подивитися без входу: кнопка «Спробувати демо» на сторінці входу відкриває застосунок із вигаданими
даними. Вони живуть у пам'яті вкладки, нічого не зберігається.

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

### Що вже працює

| | |
|---|---|
| Застосунок | https://kopiychyna.vercel.app (Vercel, команда «demchuk12's projects», проєкт `kopiychyna`) |
| База й вхід | Supabase, проєкт `mwwwrxemcfiypcqbqkxi` (eu-central-1) |
| Вхід | Google OAuth, клієнт у Google Cloud-проєкті «Kopuychuna» |

### Як викладати зміни

- **Код**: пуш у `main` — Vercel сам збирає й публікує. Пуш в іншу гілку дає preview-адресу.
- **Схема бази**: Vercel міграцій не застосовує. Нову міграцію спершу перевірте локально
  (`npm run db:reset`, `npm run db:test`), потім застосуйте до хмарного проєкту, **до** пушу коду,
  який на неї спирається:

  ```sh
  npx supabase login
  npx supabase link --project-ref mwwwrxemcfiypcqbqkxi
  npx supabase db push
  ```

  Перші дві міграції застосовано через Supabase MCP, тож у хмарі вони записані з іншими версіями.
  Перед першим `db push` вирівняйте історію (один раз):

  ```sh
  npx supabase migration repair --status reverted 20261207114644 20261207114757
  npx supabase migration repair --status applied 20261207000000 20261207000100
  npx supabase migration list   # локальні й хмарні версії мають збігтися
  ```

### Друга людина

Поки OAuth-застосунок у Google у статусі «Testing», увійти можуть лише люди зі списку
Google Cloud → Google Auth Platform → Audience → **Test users**. Додайте туди пошту партнера, потім
надішліть код запрошення з Налаштувань.

### З нуля (новий проєкт)

1. **Supabase**: створіть проєкт і застосуйте міграції (`link` + `db push`, як вище).
2. **Google Cloud** → Google Auth Platform:
   - налаштуйте екран згоди (Branding): назва, пошта підтримки, аудиторія **External**;
   - у Audience → Test users додайте обох людей;
   - Clients → Create client → **Web application**:
     - Authorized JavaScript origins: `https://<домен-vercel>`
     - Authorized redirect URIs: `https://<ref>.supabase.co/auth/v1/callback`
   - скопіюйте Client ID і Secret одразу: secret більше не покажуть.
3. **Supabase** → Authentication:
   - Sign In / Providers → Google: увімкніть, вставте Client ID і Secret;
   - URL Configuration: Site URL `https://<домен-vercel>`, Redirect URLs `https://<домен-vercel>/**`.
     Без цього після входу Google поверне на localhost.
4. Впишіть URL проєкту і publishable key у `src/environments/environment.prod.ts` (ключ публічний,
   його можна комітити; доступ обмежує RLS).
5. **Vercel**: New Project → імпорт репозиторію. Якщо репо не видно, дайте GitHub-застосунку
   Vercel доступ до нього (GitHub → Settings → Applications → Vercel → Repository access).
   `vercel.json` уже задає збірку, теку `dist/kopiychyna/browser` і SPA-маршрути.

Безкоштовний проєкт Supabase засинає після тижня без запитів; при щоденному використанні цього не
станеться. Розбудити: Supabase dashboard → Restore project.

## Документи

- [CLAUDE.md](CLAUDE.md) — правила проєкту й структура коду
- [DECISIONS.md](DECISIONS.md) — чому зроблено саме так
- [docs/PLAN.md](docs/PLAN.md) — початковий план MVP
