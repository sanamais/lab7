import fs from 'node:fs';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { errorHandler, notFound } from './errors.js';
import { formsRouter } from './routes/forms.js';
import { inventoryRouter } from './routes/inventory.js';
import { searchRouter } from './routes/search.js';

// Документація — окремий файл OpenAPI, який оновлюється разом із таблицею API в README.
const openapi = JSON.parse(fs.readFileSync(new URL('../docs/openapi.json', import.meta.url), 'utf8'));

export function createApp({ cacheDir }) {
  const app = express();
  app.disable('x-powered-by');
  app.locals.cacheDir = cacheDir;

  app.use(formsRouter);
  app.use(inventoryRouter);
  app.use(searchRouter);
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
