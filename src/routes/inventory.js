import { Router } from 'express';
import { methodNotAllowed } from '../errors.js';
import { createItem, getItem, listItems, parseId, toDto, validateName } from '../items.js';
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
  .all(methodNotAllowed('GET', 'HEAD'));
