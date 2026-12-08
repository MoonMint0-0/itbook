#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════
# TODO(день 2): ПОДГОТОВКА ЧИСТОЙ СИСТЕМЫ (Ubuntu 22.04/24.04, ВМ)
# Требования (TASK.md, день 2):
#   - set -euo pipefail; идемпотентность - повторный запуск не ломает;
#   - установка git, docker, docker compose (проверяй "уже стоит?");
#   - systemctl enable --now docker; usermod -aG docker "$USER";
#   - cp .env.example .env (если .env нет);
#   - docker compose up -d --build;
#   - цикл ожидания + curl http://localhost:3000/api/health -> {"status":"ok"}.
# Приёмка: чистая ВМ -> bash scripts/provision.sh -> health ok;
# второй запуск - без ошибок. Состав ПО опиши в главе 1 (таблица версий).
# ═══════════════════════════════════════════════════════════════════
set -euo pipefail
# echo "provision.sh не реализован - это задание дня 2 (см. TASK.md)" >&2
# exit 1


# ПРОВЕРКА GIT ЕСЛИ НЕТУ УСТАНОВКА
if ! command -v git &> /dev/null; then
    echo "Установка Git..."
    apt-get update && apt-get install -y git
else
    echo "Git уже установлен."
fi

# ПРОВЕРКА DOCKER И УСТАНОВКА
if ! command -v docker &> /dev/null; then
    echo "Установка Docker..."
    curl -fsSL https://get.docker.com -o get-docker.sh
    sh get-docker.sh
    rm get-docker.sh
else
    echo "Docker уже установлен."
fi

systemctl enable --now docker

REAL_USER=${SUDO_USER:-$USER}

# ЕСТЬ ЛИ USER В ГРУППЕ DOCKER
if ! groups "$USER" | grep -q "\bdocker\b"; then
    usermod -aG docker "$REAL_USER"
    echo "Пользователь добавлен в группу docker. (Возможно, потребуется перелогиниться)"
fi

# ПРОВЕРКА НА СУЩЕСТВОВАНИЕ ENV
if [ ! -f .env ]; then
    echo "Файл .env не найден. Создаю из .env.example..."
    if [ -f .env.example ]; then
        cp .env.example .env
    else
        touch .env
    fi
else
    echo "Файл .env уже существует."
fi

docker compose up -d --build

echo "цикл ожидания http://localhost:3000/api/health"

MAX_ATTEMPTS=30
ATTEMPT=1
sleep 3

while [ $ATTEMPT -le $MAX_ATTEMPTS ]; do
    RESPONSE=$(curl -s -f http://localhost:3000/api/health || true)
    
    if echo "$RESPONSE" | grep -q '"status":"ok"'; then
        echo "успешно запущено"
        break
    fi
    
    echo "Попытка $ATTEMPT/$MAX_ATTEMPTS Ждем 2 секунды."
    sleep 2
    ATTEMPT=$((ATTEMPT + 1))
done

if [ $ATTEMPT -gt $MAX_ATTEMPTS ]; then
    echo "API не запустилось" >&2
    echo "Вывод логов контейнера server:"
    docker compose logs server
    exit 1
fi


echo "успешно б****"