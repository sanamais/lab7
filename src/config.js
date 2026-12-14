import { Command } from 'commander';

/**
 * Розбирає аргументи командного рядка. Усі три параметри обов'язкові:
 * якщо якогось немає, commander виводить помилку і завершує процес з кодом 1.
 */
export function parseArgs(argv = process.argv) {
  const program = new Command();
  program
    .name('inventory-service')
    .description('Сервіс інвентаризації (Express.js 5 + PostgreSQL)')
    .requiredOption('-H, --host <address>', 'адреса, на якій слухає сервер')
    .requiredOption('-p, --port <number>', 'порт сервера', parsePort)
    .requiredOption('-c, --cache <path>', 'директорія для файлів фото')
    .showHelpAfterError('(запустіть з --help, щоб побачити всі параметри)');

  program.parse(argv);
  return program.opts();
}

function parsePort(value) {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Некоректний порт "${value}": очікується ціле число 1..65535`);
  }
  return port;
}
