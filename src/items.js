import { pool } from './db.js';
import { HttpError } from './errors.js';

// Усі запити параметризовані ($1, $2, ...): дані клієнта ніколи не склеюються з SQL.

const MAX_INT = 2147483647; // межа типу SERIAL (integer) у PostgreSQL

/** Перетворює ідентифікатор з рядка на число або кидає 400. */
export function parseId(value) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!/^\d+$/.test(text) || Number(text) < 1 || Number(text) > MAX_INT) {
    throw new HttpError(400, `Некоректний ідентифікатор "${value ?? ''}": очікується додатне ціле число`);
  }
  return Number(text);
}

/** Перевіряє назву речі: обов'язковий непорожній рядок до 255 символів. */
export function validateName(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new HttpError(400, 'Назва речі обов\'язкова і не може бути порожньою');
  }
  if (value.trim().length > 255) {
    throw new HttpError(400, 'Назва речі задовга: максимум 255 символів');
  }
  return value.trim();
}

/** Представлення речі для клієнта: замість імені файлу — посилання на підресурс фото. */
export function toDto(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    photo_url: row.photo_filename ? `/inventory/${row.id}/photo` : null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function createItem({ name, description, photo }) {
  const { rows } = await pool.query(
    `INSERT INTO items (name, description, photo_filename, photo_mime)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [name, description, photo?.filename ?? null, photo?.mime ?? null],
  );
  return rows[0];
}

export async function listItems() {
  const { rows } = await pool.query('SELECT * FROM items ORDER BY id');
  return rows;
}

/** Повертає рядок речі або кидає 404. */
export async function getItem(id) {
  const { rows } = await pool.query('SELECT * FROM items WHERE id = $1', [id]);
  if (rows.length === 0) throw new HttpError(404, `Річ з id ${id} не знайдено`);
  return rows[0];
}

/**
 * Перевіряє тіло PATCH: дозволені лише name і description, хоча б одне з них.
 * Поля, які формує сервер (id, photo_url, дати), змінювати не можна.
 */
export function validatePatch(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Тіло запиту має бути JSON-об\'єктом');
  }
  const allowed = ['name', 'description'];
  const unknown = Object.keys(body).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) {
    throw new HttpError(400, `Поля ${unknown.map((k) => `"${k}"`).join(', ')} не можна змінювати: дозволені лише "name" і "description"`);
  }
  if (!('name' in body) && !('description' in body)) {
    throw new HttpError(400, 'Передайте хоча б одне з полів "name" або "description"');
  }
  const changes = {};
  if ('name' in body) changes.name = validateName(body.name);
  if ('description' in body) {
    if (typeof body.description !== 'string') {
      throw new HttpError(400, 'Поле "description" має бути рядком');
    }
    changes.description = body.description;
  }
  return changes;
}

/** Змінює назву та/або опис; повертає оновлений рядок або кидає 404. */
export async function updateItem(id, { name, description }) {
  const { rows } = await pool.query(
    `UPDATE items
        SET name = COALESCE($2, name),
            description = COALESCE($3, description),
            updated_at = now()
      WHERE id = $1
      RETURNING *`,
    [id, name ?? null, description ?? null],
  );
  if (rows.length === 0) throw new HttpError(404, `Річ з id ${id} не знайдено`);
  return rows[0];
}

/** Записує нове фото речі; повертає оновлений рядок. */
export async function setItemPhoto(id, photo) {
  const { rows } = await pool.query(
    `UPDATE items
        SET photo_filename = $2, photo_mime = $3, updated_at = now()
      WHERE id = $1
      RETURNING *`,
    [id, photo.filename, photo.mime],
  );
  if (rows.length === 0) throw new HttpError(404, `Річ з id ${id} не знайдено`);
  return rows[0];
}

/** Видаляє річ; повертає видалений рядок (щоб прибрати файл фото) або кидає 404. */
export async function deleteItem(id) {
  const { rows } = await pool.query('DELETE FROM items WHERE id = $1 RETURNING *', [id]);
  if (rows.length === 0) throw new HttpError(404, `Річ з id ${id} не знайдено`);
  return rows[0];
}
