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

1. **Установить зависимости** (корень репозитория):

   ```bash
   npm run install:all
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

4. **Запустить frontend** (порт `5173`, прокси `/api` на `localhost:3001`):

   ```bash
   npm run dev:frontend
   ```

5. Откройте в браузере: `http://localhost:5173`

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

2. Убедиться, что в `frontend/dist` есть артефакты Vite.

3. Запустить backend: он отдаёт статику из `frontend/dist` и обрабатывает API на том же хосте.

   ```bash
   cd backend && npm start
   ```

   По умолчанию приложение слушает порт `3001`. Открыть `http://localhost:3001` (если не настроен reverse-proxy).

## Переменные окружения (backend)

| Переменная            | Описание |
|-----------------------|----------|
| `PORT`                | Порт HTTP-сервера (по умолчанию `3001`) |
| `DB_PATH`             | Путь к файлу SQLite (по умолчанию `backend/data/portfolio.db`) |
| `JWT_SECRET`          | Секрет для подписи токенов сессии (в production задайте длинную случайную строку) |
| `NODE_ENV`            | При значении `test` отключается логирование morgan |
| `SQLITE_JOURNAL_MODE` | Если `DELETE`, используется режим журнала DELETE вместо WAL |

## Структура репозитория

```
PortfolioOS-main/
├── package.json          # Скрипты: install:all, seed, dev:*, build, test
├── backend/
│   ├── src/
│   │   ├── server.js     # Точка входа, маршруты API
│   │   ├── db/           # SQLite: схема, миграции, seed
│   │   ├── routes/       # auth, users, products, tasks, analytics, jira, …
│   │   ├── services/     # jira.js — клиент JIRA REST API v2
│   │   └── middleware/
│   └── tests/
├── frontend/
│   ├── src/
│   │   ├── App.jsx       # Маршрутизация
│   │   ├── pages/        # Сводная очередь, продукты, настройки, …
│   │   ├── components/
│   │   └── lib/          # api.js, score.js (формулы RICE)
│   └── vite.config.js    # Прокси /api → localhost:3001 (dev)
└── docs/
    └── JIRA-INTEGRATION-RU.md   # Подробная инструкция по JIRA
```

## API (кратко)

- Публично: `GET /api/health`, `POST /api/auth/*`
- С авторизацией (`Authorization: Bearer <token>`): продукты, задачи, релизы, настройки, аналитика, **JIRA** (`/api/jira/test`, `/api/jira/import`, `/api/jira/export-scores`), сводная очередь `GET /api/unified`, правка задачи по id `PATCH /api/tasks/:id`

## Интеграция с JIRA

Пошаговая настройка для администраторов: [docs/JIRA-INTEGRATION-RU.md](docs/JIRA-INTEGRATION-RU.md).

## Тесты

```bash
npm test
```

Запускает Jest в каталоге `backend`.

## Лицензия

Проект помечен как `private` в `package.json`. Уточните условия использования у владельцев репозитория.
