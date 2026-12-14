import express, { Router } from 'express';
import { HttpError, methodNotAllowed } from '../errors.js';
import {
  createItem, getItem, listItems, parseId, toDto, updateItem, validateName, validatePatch,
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
  .all(methodNotAllowed('GET', 'HEAD', 'PATCH'));

/** Зміна даних речі приймається лише в JSON, інакше 415. */
function requireJson(req, res, next) {
  if (!req.is('application/json')) {
    return next(new HttpError(415, 'Очікується тіло у форматі application/json'));
  }
  next();
}
