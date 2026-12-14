import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { methodNotAllowed } from '../errors.js';

const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public');

export const formsRouter = Router();

// Кожна форма — окремий HTML-файл, який сервер віддає як text/html.
for (const file of ['RegisterForm.html', 'SearchForm.html']) {
  formsRouter
    .route(`/${file}`)
    .get((req, res) => res.sendFile(path.join(publicDir, file)))
    .all(methodNotAllowed('GET', 'HEAD'));
}
