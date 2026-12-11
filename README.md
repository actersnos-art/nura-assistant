# Nura 2 — личный ИИ для Vercel

Next.js App Router + TypeScript. Четыре режима, русский / Azərbaycan / English,
LLM-streaming, точные инструменты, подсказки при вводе и память в вашем браузере.
**Работает без LLM-ключа.** В таком режиме это честный движок правил, а не большая нейросеть.

> Готово к загрузке в ваш GitHub. Репозиторий и сайт автоматически не создавались.
> GitHub Pages не запускает серверные API Next.js — размещайте код в GitHub, приложение в Vercel.

## 1. Запустить на компьютере

Нужен **Node.js 22 LTS**: https://nodejs.org. Распакуйте архив, откройте терминал в `v2-vercel`.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

PowerShell вместо `cp`: `Copy-Item .env.example .env.local`.
Откройте http://localhost:3000. Остановка: Ctrl+C.
В отсутствие ключей всё уже работает. Для production локально:

```bash
npm test
npm run lint
npm run typecheck
npm run build
npm start
```

## 2. Сделать умнее — подключить модель

Откройте `.env.local`. Не публикуйте этот файл и не используйте префикс `NEXT_PUBLIC_`
для ключей. Установите **один** из вариантов ниже и длинный случайный `APP_ACCESS_TOKEN`.
Этот пароль защищает платный API; без него сервер **не вызывает LLM**, даже если ключ есть.
Сгенерировать пароль: `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`.
После изменений перезапустите `npm run dev`. В приложении: Настройки → Пароль сервера → Сохранить.
Пароль остаётся в sessionStorage текущей вкладки; вкладка/XSS/расширения имеют доступ к нему.

| Провайдер | Что добавить в `.env.local` | Модель по умолчанию |
|---|---|---|
| OpenAI / совместимый | `LLM_PROVIDER=openai`, `OPENAI_API_KEY=...`; для другого endpoint ещё `OPENAI_BASE_URL=https://.../v1` | `gpt-4o-mini` |
| Groq | `LLM_PROVIDER=groq`, `GROQ_API_KEY=...` | `llama-3.3-70b-versatile` |
| Google Gemini | `LLM_PROVIDER=gemini`, `GEMINI_API_KEY=...` | `gemini-2.5-flash` |
| Ollama | `LLM_PROVIDER=ollama`, `OLLAMA_URL=http://127.0.0.1:11434`, `LLM_MODEL=qwen2.5:7b` | `qwen2.5:7b` |

Пример целого файла:

```dotenv
LLM_PROVIDER=groq
GROQ_API_KEY=ваш_ключ
LLM_MODEL=llama-3.3-70b-versatile
APP_ACCESS_TOKEN=ваш_длинный_случайный_пароль
```

Ключ приобретайте в кабинете выбранного провайдера; у него могут быть расходы и лимиты.
Названия/доступность моделей меняются: `LLM_MODEL` переопределяет модель.
В `auto` приоритет: Groq → OpenAI → Gemini → Ollama → offline.
Принудительно без модели: `LLM_PROVIDER=offline`.
При сбое или таймауте ответит offline-движок с видимым предупреждением.
Режим логики: сначала краткий план и критерий проверки в блоке «Рассуждение»,
потом ответ. Это сгенерированное объяснение, **не скрытые мысли модели**.
Поля private reasoning провайдеров игнорируются.

Для Ollama установите https://ollama.com и выполните `ollama pull qwen2.5:7b`.
На Vercel `localhost` — компьютер Vercel, не ваш! Для Ollama нужен свой защищённый
HTTPS-сервер, доступный Vercel. Не открывайте незащищённый порт Ollama в интернет.

## 3. Загрузить в GitHub — пошагово

1. Зарегистрируйтесь на https://github.com и установите Git: https://git-scm.com.
2. Нажмите `+` → **New repository**, имя `nura-assistant`, выберите Private или Public.
   **Не добавляйте** README / .gitignore / лицензию на сайте — они уже в архиве.
3. Нажмите **Create repository**.
4. В терминале папки `v2-vercel` выполните (замените `ВАШ_ЛОГИН`):

```bash
# В распакованной папке уже есть .git с чистым начальным коммитом.
# Если ваш архиватор удалил скрытые файлы — выполните:
# git init
# git add .
# git -c user.name="Ваше имя" -c user.email="ваш@email" commit -m "Initial Nura v2"
git branch -M main
git remote add origin https://github.com/ВАШ_ЛОГИН/nura-assistant.git
git push -u origin main
```

5. Если GitHub просит войти — используйте браузерную авторизацию Git Credential Manager /
   GitHub CLI (`gh auth login`), не обычный пароль аккаунта.
6. Обновите страницу репозитория: должны появиться `app/`, `lib/`, `package.json`.
   `.env.local`, `node_modules` и `.next` не должны попасть в GitHub.

Если `origin` уже существует: `git remote set-url origin https://github.com/ВАШ_ЛОГИН/nura-assistant.git`.
Если GitHub-репозиторий не пустой, проще создать новый пустой — не используйте force push.

## 4. Vercel — первый запуск

1. Откройте https://vercel.com, **Sign Up / Continue with GitHub**.
2. **Add New… → Project**, разрешите доступ к `nura-assistant`, нажмите **Import**.
3. Framework Preset: **Next.js**. Root Directory: `./`, если загрузили содержимое `v2-vercel`.
   Если в GitHub лежит вся родительская папка, укажите `v2-vercel`.
4. Build Command: `npm run build`, Install Command: `npm ci`, Node.js: **22.x**.
5. **Environment Variables**: добавьте провайдера, ключ, модель и `APP_ACCESS_TOKEN`.
   Можно ничего не добавлять — будет работать offline-движок.
6. Нажмите **Deploy**, дождитесь завершения сборки, откройте выданный адрес `*.vercel.app`.
7. Настройки приложения → введите пароль сервера. Проверьте сообщение в режиме «Общение».
8. Меняли env после публикации? Deployments → последний deployment → **Redeploy**.
9. Дальнейшие `git push` в `main` запускают Vercel автоматически.

### Кнопка Deploy with Vercel

После шага 3 замените **YOUR_GITHUB_USERNAME** в обеих ссылках ниже на ваш логин
и сохраните README в GitHub. До замены это **шаблон ссылки, а не существующий репозиторий**.
После замены кнопка создаёт Vercel-приложение из вашего репозитория за один поток.
Секреты добавляются в Settings → Environment Variables; без них запуск offline.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FYOUR_GITHUB_USERNAME%2Fnura-assistant)

```text
https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FYOUR_GITHUB_USERNAME%2Fnura-assistant
```

## Возможности и примеры

| Действие | Как проверить |
|---|---|
| Точная математика | `0.1 + 0.2` → `0.3`; `25 * (4 + 2)` → `150` |
| Конвертация без валют | `10 km to m`, `2 kg to g`, `32 f to c`, `1 h to min` |
| Дата / время | `время`, `date`, `saat` → UTC сервера |
| Красивый JSON | `json: {"name":"Nura","version":2}` |
| Запомнить | `Запомни: я изучаю Python`, `Меня зовут Лейла`, `Remember: I like Rust` |
| Вспомнить | `Что ты помнишь?`, `What do you remember?`, `Nə xatırlayırsan?` |
| Перевод offline | Режим «Перевод», `az: доброе утро` → `sabahınız xeyir` |
| Предиктивный ввод | `при` → `привет`, `hel` → `hello`; Tab / → принимает слово |
| Следующая буква | Кнопка `+буква` в подсказках под полем |
| Новая беседа | Кнопка слева или Ctrl / Cmd + K |
| Тёмная тема | Кнопка луны / солнца; выбор сохраняется |
| Резервная копия | Память → Экспорт JSON / Импорт JSON |

Математика: `+ - * / %`, скобки, унарный минус, до 200 символов; нет `eval`,
степеней, имён функций. Десятичная арифметика decimal.js (40 знаков внутри,
до 20 значащих цифр в выводе; бесконечные дроби округляются).
Конвертации: mm/cm/m/km/in/ft/mi, mg/g/kg/lb, ms/s/min/h/day, ml/l, c/f/k.
Синтаксис конвертации строгий, единицы латиницей, валютных курсов и сетевого поиска нет.
Offline-код — шаблон Python, перевод — шесть фраз, не произвольная генерация.

## Память и приватность

- **Сервер не пишет на диск.** Vercel serverless не сохраняет локальные файлы.
- localStorage: диалоги (до 100 × 500 сообщений), до 100 фактов и до 400 обучающих
  текстов. Predictor восстанавливает n-граммы и trie из сохранённого корпуса при запуске.
  Экспорт сохраняет этот корпус, поэтому обучение переносится вместе с JSON.
- Память общая для этого браузера/домена, а не для аккаунта; на другом домене Vercel
  или устройстве её не будет. Используйте экспорт/импорт.
- История и память не зашифрованы. Не сохраняйте пароли, банковские данные и секреты.
- LLM получает запрос, последние 12 сообщений и сохранённые факты. Выбранный облачный
  провайдер обрабатывает эти данные по своим правилам. Подсказки не уходят провайдерам отдельно.
- «Удалить всё» очищает локальные диалоги, факты и обучение, но не ранее выгруженные JSON,
  облачную копию и данные у LLM-провайдера. Для удаления копии в облаке сначала очистите,
  затем нажмите «Сохранить в облако».
- При переполнении browser storage появится предупреждение: экспортируйте JSON.
  Импорт проверяется схемой и **заменяет**, а не объединяет данные.
- PWA кэширует оболочку и статические ресурсы, но не API-ответы. После установки и
  первого запуска без сети используются локальные правила. Для полного сброса удалите
  данные сайта (Application → Storage → Clear site data), включая service worker.

### Опционально: Upstash / Vercel KV

Создайте Redis в Upstash (или Vercel Marketplace → Storage → Upstash).
В окружении Vercel добавьте `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
и `APP_ACCESS_TOKEN`. Поддерживаются также прежние `KV_REST_API_URL`, `KV_REST_API_TOKEN`.
В Настройках приложения → введите пароль → Сохранить в облако / Восстановить из облака.
Постоянное автосохранение остаётся локальным; облако — явная резервная копия.
Облачный ключ `nura:owner:backup` общий для владельца сервера. Это single-user приложение,
**не multi-tenant SaaS**. Не раздавайте пароль нескольким независимым пользователям.

## Безопасность публичного сайта

`APP_ACCESS_TOKEN` закрывает платные LLM и резервирование; без него доступны дешёвые
offline-инструменты. Секрет сравнивается constant-time, входные размеры ограничены,
межсайтовые запросы проверяются, сырые HTML-вставки Markdown не исполняются.
Пароль — простая single-user защита, не система аккаунтов. **Встроенного распределённого
rate limiting нет.** До широкого распространения включите Vercel Firewall / rate limiting,
Deployment Protection, установите лимиты расходов у LLM-провайдера.
Не считайте один пароль защитой от DDoS или утечек; при утечке смените его и redeploy.
Для нескольких пользователей нужны настоящая авторизация, изоляция данных и квоты.

## Тестирование и структура

```bash
npm test
npm run lint
npm run typecheck
npm run build
# Browser smoke (один раз поставить Chromium):
npx playwright install --with-deps chromium
npm run test:e2e
```

`app/api/chat/route.ts` — валидация и SSE pipeline.
`lib/llm` — провайдеры, промпты, fallback.
`lib/tools` — calculator/conversions/UTC/JSON.
`lib/predict` — интерполированные триграммы / биграммы / униграммы + символьный trie.
`lib/lang` — детектор и переводы UI. `lib/memory` — адаптеры и схема импорта.
`components` — responsive UI, Markdown и подсветка кода.
См. [ARCHITECTURE.md](ARCHITECTURE.md), [DESIGN.md](DESIGN.md) и [VERIFICATION.md](VERIFICATION.md).

Стабильное соединение требуется для первой установки npm и облачных LLM.
Полноценное качество az зависит от модели. Короткие и смешанные фразы определяются
эвристически — выбирайте язык ответа вручную. Токены показываются **приблизительно**
(длина ответа / 4), задержка измерена сервером. Стриминг ограничен 48 секундами приложения
и лимитами вашего Vercel-тарифа. Длинные ответы могут оборваться.

Лицензия кода: MIT. Зависимости сохраняют собственные лицензии.
