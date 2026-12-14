import path from 'node:path';
import express, { Router } from 'express';
import { HttpError, methodNotAllowed, sendError } from '../errors.js';
import {
  createItem, deleteItem, getItem, listItems, parseId, setItemPhoto, toDto, updateItem, validateName,
  validatePatch,
} from '../items.js';
import { removePhoto, requireMultipart, savePhoto, upload } from '../photos.js';

export const inventoryRouter = Router();

// POST /register — реєстрація речі з форми (multipart/form-data)
inventoryRouter
  .route('/register')
  .post(requireMultipart, upload.single('photo'), async (req, res) => {
    const { cacheDir } = req.app.locals;
    const name = validateName(req.body.inventory_name);
    const description = typeof req.body.description === 'string' ? req.body.description : '';

    const photo = req.file ? await savePhoto(cacheDir, req.file) : null;
    let row;
    try {
      row = await createItem({ name, description, photo });
    } catch (err) {
      await removePhoto(cacheDir, photo?.filename); // не залишаємо «осиротілий» файл
      throw err;
    }
    res.status(201).location(`/inventory/${row.id}`).json(toDto(row));
  })
  .all(methodNotAllowed('POST'));

// GET /inventory — перелік усіх речей
inventoryRouter
  .route('/inventory')
  .get(async (req, res) => {
    const rows = await listItems();
    res.json(rows.map(toDto));
  })
  .all(methodNotAllowed('GET', 'HEAD'));

// /inventory/:id — одна річ
inventoryRouter
  .route('/inventory/:id')
  .get(async (req, res) => {
    const row = await getItem(parseId(req.params.id));
    res.json(toDto(row));
  })
  .patch(requireJson, express.json(), async (req, res) => {
    const id = parseId(req.params.id);
    const changes = validatePatch(req.body);
    const row = await updateItem(id, changes);
    res.json(toDto(row));
  })
  .delete(async (req, res) => {
    const row = await deleteItem(parseId(req.params.id));
    await removePhoto(req.app.locals.cacheDir, row.photo_filename);
    res.status(204).end();
  })
  .all(methodNotAllowed('GET', 'HEAD', 'PATCH', 'DELETE'));

// /inventory/:id/photo — фото речі як окремий підресурс
inventoryRouter
  .route('/inventory/:id/photo')
  .get(async (req, res) => {
    const row = await getItem(parseId(req.params.id));
    if (!row.photo_filename) {
      throw new HttpError(404, `У речі з id ${row.id} ще немає фото`);
    }
    // Content-Type зображення + inline: браузер показує фото, а не пропонує його завантажити
    res.sendFile(path.join(req.app.locals.cacheDir, row.photo_filename), {
      headers: {
        'Content-Type': row.photo_mime,
        'Content-Disposition': 'inline',
        'X-Content-Type-Options': 'nosniff',
      },
    }, (err) => {
      if (err && !res.headersSent) {
        sendError(res, 404, 'Файл фото відсутній на диску');
      }
    });
  })
  .put(requireMultipart, upload.single('photo'), async (req, res) => {
    const { cacheDir } = req.app.locals;
    const id = parseId(req.params.id);
    const old = await getItem(id); // 404 ще до збереження файлу
    if (!req.file) {
      throw new HttpError(400, 'Файл фото не передано: очікується поле "photo"');
    }
    const photo = await savePhoto(cacheDir, req.file);
    let row;
    try {
      row = await setItemPhoto(id, photo);
    } catch (err) {
      await removePhoto(cacheDir, photo.filename);
      throw err;
    }
    await removePhoto(cacheDir, old.photo_filename); // старе фото більше не потрібне
    res.json(toDto(row));
  })
  .all(methodNotAllowed('GET', 'HEAD', 'PUT'));

/** Зміна даних речі приймається лише в JSON, інакше 415. */
function requireJson(req, res, next) {
  if (!req.is('application/json')) {
    return next(new HttpError(415, 'Очікується тіло у форматі application/json'));
  }
  next();
}
