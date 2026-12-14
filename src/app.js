import express from 'express';

export function createApp({ cacheDir }) {
  const app = express();
  app.locals.cacheDir = cacheDir;
  return app;
}
