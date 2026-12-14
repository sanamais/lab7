import { STATUS_CODES } from 'node:http';
import multer from 'multer';

/** Помилка з кодом стану HTTP, яку кидають обробники маршрутів. */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Єдиний формат відповіді з помилкою для всіх операцій. */
export function sendError(res, status, message) {
  res.status(status).json({ status, error: STATUS_CODES[status], message });
}

/**
 * Обробник для існуючого шляху з непідтримуваним методом:
 * 405 і заголовок Allow зі списком дозволених методів.
 */
export function methodNotAllowed(...allowed) {
  const allow = allowed.join(', ');
  return (req, res) => {
    res.set('Allow', allow);
    sendError(res, 405, `Метод ${req.method} не підтримується для ${req.path}. Дозволено: ${allow}`);
  };
}

/** Шлях, якого немає в API. */
export function notFound(req, res) {
  sendError(res, 404, `Шлях ${req.method} ${req.path} не існує`);
}

const MULTER_MESSAGES = {
  LIMIT_FILE_SIZE: [413, 'Файл завеликий: максимальний розмір фото — 5 МБ'],
  LIMIT_UNEXPECTED_FILE: [400, 'Неочікуване поле з файлом: фото передається в полі "photo"'],
};

/** Централізована обробка помилок (Express 5 сам передає сюди помилки async-обробників). */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return sendError(res, err.status, err.message);
  }
  if (err instanceof multer.MulterError) {
    const [status, message] = MULTER_MESSAGES[err.code] ?? [400, `Помилка розбору форми: ${err.message}`];
    return sendError(res, status, message);
  }
  if (err.type === 'entity.parse.failed') {
    return sendError(res, 400, 'Тіло запиту — невалідний JSON');
  }
  if (err.type === 'entity.too.large') {
    return sendError(res, 413, 'Тіло запиту завелике');
  }
  console.error(err);
  sendError(res, 500, 'Внутрішня помилка сервера');
}
