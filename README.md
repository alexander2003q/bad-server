# WebLarek. Плохой сервер

Стартер спринта 18. Для запуска нужен Docker с Compose.

## Информация о проектной работе

- Автор: Новак Александр
- Репозиторий: https://github.com/alexander2003q/bad-server

## Запуск

Перед первым запуском создайте файлы окружения из примеров.

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Запустите MongoDB и импортируйте учебные данные.

```bash
docker compose up -d --wait mongo
docker compose exec -T mongo mongoimport --authenticationDatabase admin -u root -p example -d weblarek -c users --jsonArray < .dump/weblarek.users.json
docker compose exec -T mongo mongoimport --authenticationDatabase admin -u root -p example -d weblarek -c products --jsonArray < .dump/weblarek.products.json
docker compose up -d --build
```

Откройте каталог на http://localhost/. Вход доступен на http://localhost/login/, админка — на http://localhost/admin/. Учебные учётные записи описаны в [инструкции к данным](.dump/README.md).

Если порт 80 занят, задайте другой, например `BAD_SERVER_HTTP_PORT=18018 docker compose up -d`, и откройте http://localhost:18018/.

## Проверка качества и безопасности

```bash
cd backend && npm ci && npm run build && npm run lint && npm audit
cd ../frontend && npm ci && npm run build && npm run lint && npm audit
```

В приложении настроены CSRF-токены, проверка ролей, защита запросов к MongoDB, ограничения размера запросов и файлов, проверка содержимого изображений, безопасная раздача статических файлов, CORS, security-заголовки и rate limiting. Пользовательский HTML санитизируется на сервере, а текстовые данные выводятся средствами React без прямой вставки в DOM.
