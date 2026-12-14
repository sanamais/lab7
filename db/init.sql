-- Скрипт ініціалізації бази. Виконується образом postgres лише один раз,
-- коли том із даними порожній (перший запуск docker compose up).
CREATE TABLE IF NOT EXISTS items (
    id             SERIAL PRIMARY KEY,
    name           VARCHAR(255) NOT NULL CHECK (btrim(name) <> ''),
    description    TEXT         NOT NULL DEFAULT '',
    photo_filename VARCHAR(255) UNIQUE,
    photo_mime     VARCHAR(50),
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    -- ім'я файлу і його MIME-тип або обидва задані, або обидва відсутні
    CHECK ((photo_filename IS NULL) = (photo_mime IS NULL))
);
