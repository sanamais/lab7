import { Router } from 'express';
import { methodNotAllowed } from '../errors.js';
import { getItem, parseId, toDto } from '../items.js';

export const searchRouter = Router();

// GET /search?id=1&includePhoto=on — обробник форми пошуку.
// Форма надсилає дані методом GET у рядку запиту (application/x-www-form-urlencoded):
// пошук нічого не змінює, а результат можна зберегти в закладках.
// Браузер додає includePhoto=on лише для увімкненого прапорця; вимкнений не надсилається зовсім.
searchRouter
  .route('/search')
  .get(async (req, res) => {
    const row = await getItem(parseId(req.query.id));
    const includePhoto = req.query.includePhoto !== undefined;
    const { photo_url: photoUrl, ...item } = toDto(row);
    res.json(includePhoto ? { ...item, photo_url: photoUrl } : item);
  })
  .all(methodNotAllowed('GET', 'HEAD'));
