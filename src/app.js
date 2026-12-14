import express from 'express';
import { errorHandler, notFound } from './errors.js';
import { formsRouter } from './routes/forms.js';
import { inventoryRouter } from './routes/inventory.js';
import { searchRouter } from './routes/search.js';

export function createApp({ cacheDir }) {
  const app = express();
  app.disable('x-powered-by');
  app.locals.cacheDir = cacheDir;

  app.use(formsRouter);
  app.use(inventoryRouter);
  app.use(searchRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
