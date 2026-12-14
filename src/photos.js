import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { HttpError } from './errors.js';

export const MAX_PHOTO_SIZE = 5 * 1024 * 1024; // 5 МБ

/**
 * Файл тримаємо в пам'яті, доки не перевіримо, що це справді зображення:
 * на диск потрапляють лише валідні фото, тимчасових файлів прибирати не треба.
 */
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_SIZE, files: 1 },
});

/** Форми з файлом мають надходити як multipart/form-data, інакше 415. */
export function requireMultipart(req, res, next) {
  if (!req.is('multipart/form-data')) {
    return next(new HttpError(415, 'Очікується тіло у форматі multipart/form-data'));
  }
  next();
}

/**
 * Визначає тип зображення за «магічними байтами» вмісту файлу, а не за
 * Content-Type чи розширенням, які повідомляє клієнт і яким довіряти не можна.
 */
export function detectImageType(buf) {
  const starts = (bytes, offset = 0) => bytes.every((b, i) => buf[offset + i] === b);
  if (buf.length >= 3 && starts([0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', ext: '.jpg' };
  if (buf.length >= 8 && starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: 'image/png', ext: '.png' };
  }
  const head = buf.subarray(0, 12).toString('latin1');
  if (head.startsWith('GIF87a') || head.startsWith('GIF89a')) return { mime: 'image/gif', ext: '.gif' };
  if (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') return { mime: 'image/webp', ext: '.webp' };
  return null;
}

/** Перевіряє файл і зберігає його в директорію фото під випадковим іменем. */
export async function savePhoto(cacheDir, file) {
  const type = detectImageType(file.buffer);
  if (!type) {
    throw new HttpError(400, 'Файл не є зображенням: підтримуються JPEG, PNG, GIF і WebP');
  }
  const filename = `${randomUUID()}${type.ext}`;
  await fs.writeFile(path.join(cacheDir, filename), file.buffer);
  return { filename, mime: type.mime };
}

/** Видаляє файл фото (якщо його вже немає — не помилка). */
export async function removePhoto(cacheDir, filename) {
  if (!filename) return;
  await fs.rm(path.join(cacheDir, path.basename(filename)), { force: true });
}
