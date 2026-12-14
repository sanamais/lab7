# Сервіс інвентаризації (лабораторна робота № 7)

Веб-сервіс на **Express.js 5**, який веде облік речей (назва, опис, фото), зберігає дані в
**PostgreSQL**, фото — файлами на диску, і працює в **Docker Compose**.

## Запуск

Потрібні Docker Desktop (або Docker Engine з плагіном Compose) і Git.

```bash
git clone https://github.com/sanamais/lab7.git
cd lab7
cp .env.sample .env        # і впишіть свої значення (особливо POSTGRES_PASSWORD)
docker compose up -d --build
```

| Що | Адреса |
|---|---|
| Форма реєстрації | http://localhost:3000/RegisterForm.html |
| Форма пошуку | http://localhost:3000/SearchForm.html |
| Swagger UI | http://localhost:3000/docs |
| Інспектор Node.js (Chrome → `chrome://inspect`) | `localhost:9229` |

Журнал сервера: `docker compose logs -f app`. Зупинка: `docker compose down`
(дані й фото зберігаються в томах `pgdata` і `photos`; `docker compose down --volumes` видаляє їх).

Сервер можна запустити й без Docker (потрібна доступна база і `.env` з `DB_HOST`):

```bash
npm install
node src/main.js --host 127.0.0.1 --port 3000 --cache ./uploads
```

Усі три параметри (`--host`, `--port`, `--cache`) обов'язкові; без них програма виводить помилку.

## Структура проєкту

```
lab7/
├── compose.yaml          # сервіси app (Express) і db (PostgreSQL), томи pgdata і photos
├── Dockerfile            # образ сервера: npm ci + nodemon --inspect=0.0.0.0:9229
├── nodemon.json          # що відстежує nodemon (polling для bind mount у Docker Desktop)
├── .env.sample           # зразок налаштувань (.env у репозиторій не потрапляє)
├── db/init.sql           # скрипт ініціалізації бази (таблиця items)
├── docs/openapi.json     # специфікація OpenAPI для Swagger UI (/docs)
├── public/               # HTML-форми RegisterForm.html і SearchForm.html
├── src/
│   ├── main.js           # точка входу: аргументи, директорія фото, перевірка бази, listen
│   ├── config.js         # розбір аргументів командного рядка (commander)
│   ├── app.js            # створення Express-застосунку, підключення маршрутів і Swagger
│   ├── db.js             # пул з'єднань PostgreSQL (параметри з .env)
│   ├── items.js          # SQL-запити до таблиці items і перевірка даних
│   ├── photos.js         # приймання, перевірка, збереження та видалення фото
│   ├── errors.js         # HttpError, формат помилки, 404/405, обробник помилок
│   └── routes/           # forms.js, inventory.js, search.js
├── test-data/            # файли для колекції Postman
└── collection.json       # колекція Postman
```

## Тестування в Postman

Імпортуйте `collection.json` (File → Import). Адреса сервера задана змінною колекції `baseUrl`
(`http://localhost:3000`). Запити, що надсилають файли, беруть їх із `test-data/`, тож у
Postman (Settings → General → Working directory) вкажіть корінь репозиторію. Колекцію
запускайте цілком (Run collection): запити реєстрації зберігають `itemId` і `itemNoPhotoId`,
які використовують наступні запити. Кожен запит має тест коду стану.

## Таблиця API

### Ресурси

| Ресурс | Шлях | Опис |
|---|---|---|
| Колекція речей | `/inventory` | усі зареєстровані речі |
| Річ | `/inventory/{id}` | одна річ; `id` — додатне ціле число, яке призначає сервер |
| Фото речі (підресурс) | `/inventory/{id}/photo` | двійковий файл зображення речі |
| Форми | `/RegisterForm.html`, `/SearchForm.html` | HTML-сторінки для браузера |
| Обробники форм | `/register`, `/search` | приймають дані з форм |
| Документація | `/docs` | Swagger UI |

### Представлення речі (JSON)

```json
{
  "id": 1,
  "name": "Ноутбук Lenovo",
  "description": "Аудиторія 301",
  "photo_url": "/inventory/1/photo",
  "created_at": "2026-12-14T20:00:00.000Z",
  "updated_at": "2026-12-14T20:00:00.000Z"
}
```

| Поле | Тип | Хто формує | Примітка |
|---|---|---|---|
| `id` | integer | лише сервер | незмінний |
| `name` | string (1–255 символів) | клієнт | обов'язкове, не може бути порожнім |
| `description` | string | клієнт | необов'язкове, за замовчуванням `""` |
| `photo_url` | string \| null | лише сервер | посилання на підресурс фото або `null`, якщо фото немає |
| `created_at`, `updated_at` | string (ISO 8601) | лише сервер | |

### Формат помилки (однаковий для всіх операцій)

```json
{ "status": 404, "error": "Not Found", "message": "Річ з id 42 не знайдено" }
```

Content-Type відповіді з помилкою — `application/json`.

### Операції

| # | Дія | Метод і шлях | Тіло запиту (Content-Type) | Дані запиту | Успішна відповідь | Помилки |
|---|---|---|---|---|---|---|
| 1 | Віддати форму реєстрації | `GET /RegisterForm.html` | — | — | `200` `text/html` | — |
| 2 | Віддати форму пошуку | `GET /SearchForm.html` | — | — | `200` `text/html` | — |
| 3 | Зареєструвати річ | `POST /register` | `multipart/form-data` | `inventory_name` (string, **обов'язкове**), `description` (string, необов'язкове), `photo` (file: JPEG/PNG/GIF/WebP ≤ 5 МБ, необов'язкове) | `201` `application/json` — створена річ; заголовок `Location: /inventory/{id}` | `400` немає назви / файл не зображення / зайве поле-файл; `413` файл > 5 МБ; `415` тіло не `multipart/form-data` |
| 4 | Перелік усіх речей | `GET /inventory` | — | — | `200` `application/json` — масив речей (може бути порожнім) | — |
| 5 | Отримати річ | `GET /inventory/{id}` | — | шлях: `id` (integer) | `200` `application/json` — річ | `400` некоректний `id`; `404` речі немає |
| 6 | Змінити назву та/або опис | `PATCH /inventory/{id}` | `application/json` | шлях: `id`; тіло: `name` (string, ≥ 1 символ) та/або `description` (string) — хоча б одне | `200` `application/json` — оновлена річ | `400` некоректний `id` / невалідний JSON / порожнє тіло / порожня назва / невідоме або незмінне поле / невірний тип; `404` речі немає; `415` тіло не JSON |
| 7 | Отримати фото | `GET /inventory/{id}/photo` | — | шлях: `id` | `200` `image/jpeg` \| `image/png` \| `image/gif` \| `image/webp`, `Content-Disposition: inline` | `400` некоректний `id`; `404` речі немає або фото ще не завантажене |
| 8 | Замінити (або додати) фото | `PUT /inventory/{id}/photo` | `multipart/form-data` | шлях: `id`; тіло: `photo` (file, **обов'язкове**) | `200` `application/json` — річ з новим `photo_url` | `400` некоректний `id` / файл не передано / файл не зображення; `404` речі немає; `413` файл > 5 МБ; `415` тіло не `multipart/form-data` |
| 9 | Видалити річ | `DELETE /inventory/{id}` | — | шлях: `id` | `204` без тіла | `400` некоректний `id`; `404` речі немає |
| 10 | Знайти річ (форма пошуку) | `GET /search?id={id}&includePhoto=on` | — (query string, `application/x-www-form-urlencoded`) | `id` (integer, **обов'язкове**), `includePhoto` (прапорець: є параметр — увімкнено, немає — вимкнено) | `200` `application/json` — річ; поле `photo_url` лише якщо `includePhoto` увімкнено | `400` `id` не передано або некоректний; `404` речі немає |
| 11 | Документація | `GET /docs` | — | — | `200` `text/html` (Swagger UI) | — |

### Загальні правила

* Звернення до **існуючого шляху непідтримуваним методом** → `405 Method Not Allowed` з заголовком
  `Allow` (наприклад, `DELETE /inventory` → `Allow: GET, HEAD`).
* Звернення до **неіснуючого шляху** → `404 Not Found`.
* Непередбачена помилка сервера → `500 Internal Server Error` (у тому ж форматі помилки).
* Старе фото після заміни та фото видаленої речі видаляються з диска.
