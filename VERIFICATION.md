# Проверка smarter-v2

11 декабря 2026, база `48fba3c`, ветка `feat/smarter-v2`.
Один новый коммит на ветке; main и Vercel в этой задаче не меняются.
Реальные ключи не использовались и никуда не сохранялись.

| Команда | Результат |
|---|---|
| `npm test` на базе | 65/65 |
| `npm test` после изменений | 92/92, 4 файла |
| `npm run test:e2e` | 6/6 Chromium |
| `npm run lint` | успешно, без предупреждений |
| `npm run typecheck` | успешно |
| `npm run build` | успешно, Next 15.5.29 |
| `git diff --check` | успешно |

Новые fixtures: parser нескольких ключей, дедупликация и ротация ключей
401/403/429, порядок Groq→OpenRouter→Gemini→OpenAI, free-router OpenRouter,
пропуск пустых ключей, stream-error/empty/timeout/Stop/pre-abort, очистка частичного
ответа, пароль сервера, bounded history и сводка, ru/az/en self-facts, исправление
имени/города, cap/dedup/secret filter, локализованные примеры и справочные правила.
Logic теперь делает один LLM-запрос с публичной проверкой в ответе, а не два:
это оставляет бюджет времени на failover и не генерирует скрытые мысли.

E2E дополнен автосохранением факта после reload и сводкой длинного диалога в /memory.
Production UI walkthrough: реальная отправка вопроса об отладке (до/после),
факта и шести расчётов, открытие памяти и /memory, светлая/тёмная темы,
1440/768/390 px; pageerror и горизонтального overflow нет.
Скриншоты и логи сохранены отдельно от репозитория.
CSS/kit не менялись; используются прежние modal, muted, terminal и controls.

Реальные облачные модели, качество ответов, доступность бесплатных моделей,
квоты и Vercel production не проверены. Провайдерные вызовы — только fixtures.
WebGPU-инференс не проверен, в Chromium показан честный limited fallback.
Факты и сводка эвристические/сокращённые; старые детали могут теряться.
Секреты не вводите в чат: исходные сообщения сохраняются локально даже при
исключении из списка фактов. Распределённый rate limiter не добавлялся.
Модельные веса не обучались.

---

Ниже — архив прошлых проверок.

# Проверка браузерной модели и терминала

Обновление от 11 декабря 2026, база `d6cfb3830b5783c6b34eeb02d1001000d48aa173`.
Рабочая ветка `feat/browser-model-terminal`. В Vercel ничего не менялось; реальные ключи не использовались.

| Проверка | До | После |
|---|---|---|
| `npm test` | 46/46 | 65/65, 3 файла |
| `npm run lint` | успешно | успешно, без предупреждений |
| `npm run typecheck` | — | успешно |
| `npm run build` | — | успешно, Next 15.5.29 |
| `npm run test:e2e` | — | 4/4 Playwright |
| `git diff --check` | — | успешно |

Установка: `npm ci`, добавление WebLLM: `npm install @mlc-ai/web-llm`.
Chromium: `npx playwright install --with-deps chromium`.

Проверены fixtures: auto/server/browser, ошибка сервера/браузера, запрет сетевого
серверного вызова в browser source, progress/worker reuse, прерывание загрузки,
контракты OpenRouter/Gemini/OpenAI, Groq routing, ограничение контекста фактов,
статические справки режима правил и безопасный калькулятор терминала.
E2E: память/история, языки и тема, mobile navigation, fallback без WebGPU,
slash-команды, сохранение источника, Stop при зависшем GPU probe.

Отдельный UI walkthrough на next dev: 1440/768/390 px, обе темы,
горизонтального overflow и pageerror нет. До/после и скриншоты настроек,
ограниченного browser source и терминала сохранены отдельно от репозитория.
`loading-fixture.png` показывает только симуляцию зависшего GPU probe, не скачивание весов.
CSS-controls централизованы в globals.css; inline styles/Tailwind arbitrary values отсутствуют.
Сырые controls — существующий kit плюс Terminal с теми же классами.

## Не проверено

Реальная генерация WebLLM и повторный запуск модели без сети не проверены:
headless Chromium без подходящего WebGPU. Проверен честный fallback;
жизненный цикл модели/стриминг/кэш проверены fixtures, а не реальным GPU.
Реальные облачные вызовы/качество ru/az/en, Vercel и Upstash требуют среды владельца.
Qwen 1.5B не равна большой облачной модели; первый download около 1 ГБ,
браузер может вытеснить кэш. Терминал — slash-команды и /calc, не JS/shell.
`npm audit` показывает 3 advisory в dev-зависимостях Vitest/tinypool;
в этой задаче обновление тестового стека не выполнялось.

---

Ниже — архив проверки предыдущей версии (не результаты этого изменения).

# Проверка сборки v2

Проверено 11 декабря 2026 на изолированной Linux-машине, Node 22, Chromium.
Ничего не публиковалось на Vercel/GitHub. Реальные платные ключи и Upstash не были предоставлены.

## Команды и результаты

| Команда | Результат |
|---|---|
| `npm ci --no-fund --no-audit` | Установка из package-lock успешна |
| `npm test` | 46 / 46 Vitest, 2 файла |
| `npm run lint` | 0 ошибок / предупреждений |
| `npm run typecheck` | next typegen + strict tsc, успешно |
| `npm run build` | Успешная production-сборка Next 15.5.29 |
| `npm run test:e2e` | 2 / 2 Playwright |
| `npm audit --omit=dev` | 0 production-уязвимостей на момент проверки |
| `npm start` (production, без ключа) | Расчёты, logic summary, UI и история работают |
| `npm start` (с fixture API key, server password, mock OpenAI-compatible endpoint) | SSE summary + answer, provider/latency/tokens, успешно |

Отдельный production browser walkthrough: desktop 1440×1000, tablet 768×1024,
mobile 390×844, светлая/тёмная тема, нет горизонтального переполнения на телефоне,
нет pageerror. PWA после первого посещения повторно открыта **без сети**:
браузерный fallback вычислил `0.1+0.2 = 0.3`.
Playwright проверил память после reload, сохранение факта, ответ из памяти,
RU/AZ/EN переключение UI, Tab completion, mobile navigation и settings.
Vitest проверяет распознавание языка, backoff/trie, decimal arithmetic,
границы безопасного парсера, единицы/JSON/UTC, fallback, import schema,
SSE/провайдерные fixtures, отказ cross-origin и запрет платных вызовов без пароля.

## Файлы

Новая самостоятельная папка; v1 не изменена.

- `app/page.tsx`, `app/layout.tsx`, `app/globals.css`: оболочка Next и токены.
- `app/api/chat/route.ts`: валидированный SSE pipeline, tools, fallback, LLM.
- `app/api/memory/route.ts`: защищённое optional Upstash backup.
- `components/Assistant.tsx`, `components/Markdown.tsx`: UI, keyboard, Markdown.
- `lib/llm/*`, `lib/tools/*`, `lib/predict/*`, `lib/lang/*`, `lib/memory/*`:
  изолированные доменные модули и интерфейсы.
- `lib/server.ts`, `lib/types.ts`: границы запросов, секрет, общие типы.
- `tests/*.test.ts`, `tests/smoke.spec.ts`, конфигурации Vitest/Playwright.
- `public/*`: manifest, service worker, SVG/PNG иконки.
- `README.md`, `ARCHITECTURE.md`, `DESIGN.md`, `LICENSE`.
- `.env.example`, `.gitignore`, `.github/workflows/ci.yml`, `vercel.json`,
  `package.json`, lockfile, TypeScript/ESLint/Next configs.

CSS controls централизованы в `globals.css`; inline styles / Tailwind arbitrary
values не используются. Raw controls в Assistant/Markdown — намеренный
однослойный UI kit без стороннего component framework.
Исправлены обнаруженные при проверке origin-проверка за локальным proxy
и доступность скрытого mobile sidebar (`inert`).

## Скриншоты

Вместе с кодом отдельно сохранены:
`v2-before-v1.png`, `v2-desktop.png`, `v2-mobile.png`, `v2-tablet.png`,
`v2-dark.png`, `v2-mobile-dark.png`, `v2-logic.png`, `v2-llm-fixture.png`.
Последний явно помечен как mock, не доказательство качества реальной модели.

## Непроверенное и ограничения

- Реальные OpenAI, Groq, Gemini, Ollama и Upstash требуют доступов владельца.
  Контракты проверялись fixtures; качество моделей, расходы, реальный network latency
  и Vercel deployment не проверены.
- Deploy button — шаблон до подстановки вашего GitHub URL. Удалённый репозиторий
  не создавался: подключённого GitHub нет. Локальный initial commit приложен.
- Однопользовательское приложение: пароль, не аккаунты; cloud backup общий для
  владельца сервера. Для публичной нагрузки включите Firewall/квоты/лимит расходов.
  Распределённого rate limiter в приложении нет.
- Offline не является LLM; произвольные сложные задачи/перевод требуют модели.
- Память браузера ограничена квотой и не зашифрована; делайте экспорт/backup.
- Токены оценочные, язык эвристический, длинные ответы ограничены таймаутом.
- PWA проверялась в Chromium, не на реальном iPhone/Safari.
