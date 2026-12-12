# Nura 2 — интерфейс

Автономный интерфейс ассистента, а не копия прежней страницы. Рабочее имя Nura
и буквенный знак созданы для этого кода, зарегистрированных чужих логотипов нет.
Отдельный workspace brand не задан: нейтральные defaults output_design;
это локальная тема приложения, не утверждённый бренд владельца.

## Tokens

Источник — переменные `app/globals.css`: shell #fafafa, paper #fff, ink #262626,
muted #6b6b6b, line #e5e5e5; accent #6748fd только для небольших иконок.
Primary #18181b, white label. Тёмная тема — нейтральные #151515/#1d1d1d.
System sans, обычный текст 14, подписи 10–12, заголовок 32–48; вес до 600.
Плотные технические подписи 9–10 — сознательное исключение для вторичной информации.
Отступы 4/8/12/16/24/32/48, радиусы 4/8/12/16.
Код — единственное место с monospace.

## Kit

| CSS component | Назначение и состояния |
|---|---|
| `.btn`, `.primary`, `.danger` | Действия; hover / focus-visible / disabled |
| `.icon-btn`, `.send-btn` | Иконки с aria-label; hover / disabled; Stop во время потока |
| `.mode-tabs` | Четыре режима; aria-pressed + selected label/icon |
| `.composer`, `.input-wrap` | Focus-within, ghost text, max length, Enter/Shift+Enter/Tab |
| `.quick-card` | Стартовые задачи, disabled при загрузке, hover |
| `.chat-row`, `.search-field` | Диалоги, поиск, active, delete на hover/focus/touch |
| `.modal` | Память/настройки, focus trap, Escape, возврат фокуса |
| `.reasoning` | Нативный details/summary, явная метка модели |
| `.notice` | Ошибка/статус, aria-live через role=status |
| `.code-block` | Подсветка + copy/copy confirmation |

Стили контролов централизованы в stylesheet; raw HTML controls в единственном
client-компоненте намеренны: отдельной UI-библиотеки нет.
Старт: заголовок → 3 сценария → composer с режимами.
Работа: сообщения → разворачиваемое объяснение → метаданные.
Sidebar фиксирован на desktop, drawer на mobile. Верстка 390/768/1440.
Нет декоративных изображений, градиентов, внешних шрифтов, blur/glass.

| `.source-strip`, `.model-progress` | Источник модели, подписанный progress/Stop, loading/error/cache состояния |
| `.terminal` | Локальные slash-команды, клавиатурный ввод и scrollable log; нейтральный тёмный monospace |

Терминал — панель локальных команд, не shell. `/calc` использует существующий
десятичный парсер без eval/Function. JS и серверное исполнение намеренно отсутствуют.


| `.learning-panel`, `.knowledge-list`, `.check-field` | Обучение, поиск/правка/отключение знаний, нейтральные формы из того же kit |
| `.feedback-actions` | 👍/👎 с aria-pressed, исправление ответа |

Markov/n-gram явно подписан как статистическая модель, не нейросеть.
Фразы/слова генерируются только по явному действию, не маскируются под ответ.
