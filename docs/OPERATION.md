## 1. Требования к системе
*   **ОС:** Ubuntu 22.04 / 24.04 LTS (или Windows с WSL2).
*   **ПО:** Docker, Docker Compose.
*   **Сетевые порты:** 3000 (API), 5432 (PostgreSQL).

## 2. Установка с нуля
1. Склонируйте репозиторий: `git clone <url>`
2. Перейдите в папку: `cd itbook`
3. Запустите скрипт подготовки: `sudo bash scripts/provision.sh`

## 3. Запуск и остановка
*   **Запуск:** `docker compose up -d`
*   **Остановка:** `docker compose down`
*   **Просмотр логов:** `docker compose logs -f` (или `docker compose logs server`).

## 4. Учётные записи (тестовые)
*   **Администратор:** `admin@ithub.local` / `admin123`
*   **Пользователь:** `user@ithub.local` / `user123`

## 5. Резервное копирование БД
Чтобы сделать бэкап базы данных, выполните:
```bash
docker compose exec db pg_dump -U itbook itbook > backup.sql