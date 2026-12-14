FROM node:24-alpine

WORKDIR /app

# Спочатку лише манифести залежностей, щоб шар із node_modules кешувався
COPY package.json package-lock.json ./
# Встановлюємо і devDependencies: nodemon потрібен для розробки в контейнері
RUN npm ci

COPY . .

EXPOSE 3000 9229

# Значення HOST, PORT і CACHE_DIR приходять зі змінних середовища (.env)
CMD ["sh", "-c", "npx nodemon --inspect=0.0.0.0:9229 src/main.js --host \"$HOST\" --port \"$PORT\" --cache \"$CACHE_DIR\""]
