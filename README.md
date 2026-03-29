# PortfolioOS

**Portfolio OS** — веб-приложение для управления продуктовым портфелем: продукты, бэклоги задач (продукт / техдолг / риски), расчёт приоритета по методологии **RICE 2.0**, роадмап по кварталам, согласование задач с высоким скором, **сводная очередь** с пропорцией 5:2:1 и учётом блокеров, интеграция с **JIRA** (импорт / экспорт RICE).

## Возможности

- Учёт **продуктов** с критичностью, владельцами и цветовой маркировкой
- **Задачи** трёх типов: продуктовые, техдолг, риски — с отдельными формулами RICE 2.0
- **Сводная очередь** (главная страница): объединение бэклогов с перемежеванием 5:2:1 и повышением приоритета блокирующих задач при высоком скоре заблокированных
- **Роадмап** — распределение бэклога по кварталам с учётом ёмкости команды
- **Апрувы** задач с RICE выше порога
- **Пользователи** и роли: администратор, владелец портфеля, владелец продукта, инициатор задач, наблюдатель
- **Интеграции**: JIRA (импорт задач, связи, кастомные поля LAT/RICE, экспорт скора); задел под CodeRadar в настройках

## Стек

| Слой        | Технологии |
|------------|------------|
| Frontend   | React 18, React Router 6, Vite 5 |
| Backend    | Node.js **>= 22.5**, Express 4 |
| База данных| SQLite (`node:sqlite`, файл по умолчанию `backend/data/portfolio.db`) |

## Требования

- [Node.js](https://nodejs.org/) **22.5 или новее** (нужен встроенный `node:sqlite`)
- npm (идёт с Node.js)

## Быстрый старт (разработка)

1. **Установить зависимости** (корень репозитория — npm workspaces):

   ```bash
   npm install
   ```

2. **Заполнить базу демо-данными** (пользователи, продукты, задачи):

   ```bash
   npm run seed
   ```

3. **Запустить backend** (порт по умолчанию `3001`):

   ```bash
   npm run dev:backend
   ```

   Или из папки `backend`: `npm run dev` (режим с перезапуском при изменениях).

4. **Запустить frontend** (порт `5173`, прокси `/api` → `http://localhost:3001`):

   ```bash
   npm run dev:frontend
   ```

5. Откройте в браузере: **`http://localhost:5173`** (режим разработки)

### Демо-учётные записи (после `npm run seed`)

| Роль              | Email                        | Пароль     |
|-------------------|------------------------------|------------|
| Администратор     | `admin@portfolio-os.local`   | `admin123` |
| Владелец портфеля | `portfolio@portfolio-os.local` | `portfolio1` |
| Владелец продукта | `product@portfolio-os.local` | `product1` |
| Инициатор задач   | `creator@portfolio-os.local` | `creator1` |
| Наблюдатель       | `viewer@portfolio-os.local`  | `viewer123` |

## Production-сборка

1. Собрать frontend:

   ```bash
   npm run build
   ```

2. Запустить backend — он отдаёт статику из `frontend/dist` и API на одном хосте:

   ```bash
   cd backend && npm start
   ```

   Приложение слушает порт `3001`. Откройте **`http://localhost:3001`**.

### Docker

Dockerfile использует multi-stage build (сборка frontend + production backend в одном образе):

```bash
docker compose up --build -d
```

Приложение будет доступно по адресу **`http://localhost:3001`**.

## Переменные окружения (backend)

| Переменная                | Описание |
|---------------------------|----------|
| `PORT`                    | Порт HTTP-сервера (по умолчанию `3001`) |
| `DB_PATH`                 | Путь к файлу SQLite (по умолчанию `backend/data/portfolio.db`) |
| `JWT_SECRET`              | **Обязателен в production.** Секрет для подписи токенов (длинная случайная строка) |
| `NODE_ENV`                | `production` / `test` — в `test` отключается логирование morgan |
| `CORS_ORIGIN`             | Разрешённый origin для CORS (по умолчанию `*`) |
| `SQLITE_JOURNAL_MODE`     | Если `DELETE`, используется режим журнала DELETE вместо WAL |
| `SMTP_HOST`               | Хост SMTP-сервера (пустой = вывод писем в консоль) |
| `SMTP_PORT`               | Порт SMTP (по умолчанию `587`) |
| `SMTP_USER` / `SMTP_PASS` | Учётные данные SMTP |
| `SMTP_FROM`               | Адрес отправителя (по умолчанию `noreply@portfolio-os.local`) |
| `SMTP_REJECT_UNAUTHORIZED`| `false` — отключить проверку TLS-сертификата SMTP (по умолчанию включена) |
| `APP_URL`                 | Базовый URL приложения для ссылок в письмах |

## Структура репозитория

```
PortfolioOS-main/
├── package.json            # npm workspaces, скрипты: seed, dev:*, build, test, lint, format
├── eslint.config.js        # ESLint (flat config): React + Node.js
├── .prettierrc             # Prettier
├── Dockerfile              # Multi-stage: сборка frontend + production backend
├── docker-compose.yml      # Docker Compose с healthcheck
├── .github/workflows/ci.yml # CI: lint, test, build, docker
├── backend/
│   ├── src/
│   │   ├── server.js       # Точка входа, маршруты API
│   │   ├── db/             # SQLite: схема, миграции, seed
│   │   ├── routes/         # auth, users, products, tasks, analytics, jira, …
│   │   ├── services/       # jira.js — клиент JIRA REST API v2
│   │   ├── utils/          # email.js — SMTP-клиент
│   │   └── middleware/     # auth, errors
│   └── tests/              # Jest + Supertest
├── frontend/
│   ├── src/
│   │   ├── App.jsx         # Маршрутизация (React Router)
│   │   ├── pages/          # Сводная очередь, продукты, настройки, …
│   │   ├── components/     # Sidebar, ui.jsx (UI Kit), ErrorBoundary
│   │   ├── contexts/       # ThemeContext
│   │   ├── i18n/           # i18next (ru / en)
│   │   ├── lib/            # api.js, score.js (формулы RICE)
│   │   └── styles/         # global.css
│   └── vite.config.js      # Прокси /api → localhost:3001 (dev)
└── docs/
    ├── JIRA-INTEGRATION-RU.md
    ├── FEATURES-RU.md
    └── USER-GUIDE-RU.md
```

## API (кратко)

- Публично: `GET /api/health`, `POST /api/auth/*`
- С авторизацией (`Authorization: Bearer <token>`): продукты, задачи, релизы, настройки, аналитика, **JIRA** (`/api/jira/test`, `/api/jira/import`, `/api/jira/export-scores`), сводная очередь `GET /api/unified`, правка задачи по id `PATCH /api/tasks/:id`

## Интеграция с JIRA

Пошаговая настройка для администраторов: [docs/JIRA-INTEGRATION-RU.md](docs/JIRA-INTEGRATION-RU.md).

## Обслуживание: остановка, очистка, перезапуск

### Остановка программы

Если серверы запущены из терминала — нажмите `Ctrl+C` в каждом окне.

Если нужно найти и завершить процессы по портам:

**macOS / Linux:**

```bash
# Показать процессы на рабочих портах
lsof -i :3001 -i :5173

# Завершить процесс по PID
kill <PID>
```

**Windows (PowerShell):**

```powershell
netstat -ano | findstr ":3001 :5173"
taskkill /F /PID <PID>
```

### Очистка базы данных

**Удалить все задачи, импортированные из JIRA** (задачи, созданные вручную, останутся):

```bash
cd backend
node -e "import { getDb } from './src/db/database.js'; const db = getDb(); const c = db.prepare('SELECT COUNT(*) as c FROM tasks WHERE jira_key IS NOT NULL').get(); console.log('Удалено JIRA-задач:', c.c); db.exec('DELETE FROM tasks WHERE jira_key IS NOT NULL');"
```

**Полностью сбросить базу данных** (удалить файл и пересоздать с демо-данными):

```bash
# Остановите backend перед удалением файла!
rm -f backend/data/portfolio.db backend/data/portfolio.db-wal backend/data/portfolio.db-shm
npm run seed
```

### Перезапуск программы

```bash
# 1. Остановить текущие процессы (Ctrl+C в терминалах, или):
lsof -ti :3001 | xargs kill 2>/dev/null
lsof -ti :5173 | xargs kill 2>/dev/null

# 2. Запустить backend (терминал 1)
npm run dev:backend

# 3. Запустить frontend (терминал 2)
npm run dev:frontend
```

После запуска откройте **`http://localhost:5173`** в браузере (режим разработки).

В production (после `npm run build`) приложение доступно на **`http://localhost:3001`**.

## Тесты и линтинг

```bash
npm test          # Запускает Jest (backend)
npm run lint      # ESLint (frontend + backend)
npm run format    # Prettier (автоформатирование)
```

## Лицензия

Проект помечен как `private` в `package.json`. Уточните условия использования у владельцев репозитория.
