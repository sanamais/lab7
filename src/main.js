import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from './config.js';
import { createApp } from './app.js';
import { checkConnection } from './db.js';

const { host, port, cache } = parseArgs();

// Директорію для фото створюємо під час запуску, якщо її ще немає.
const cacheDir = path.resolve(cache);
fs.mkdirSync(cacheDir, { recursive: true });

try {
  const version = await checkConnection();
  console.log(`Підключено до бази: ${version.split(',')[0]}`);
} catch (err) {
  console.error(`Не вдалося підключитися до бази даних: ${err.message}`);
  process.exit(1);
}

const app = createApp({ cacheDir });
app.listen(port, host, () => {
  console.log(`Сервер працює на http://${host}:${port}, фото зберігаються в ${cacheDir}`);
});
