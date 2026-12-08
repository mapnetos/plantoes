#!/bin/sh
# Entrypoint da aplicação: espera o banco, aplica migrações e executa o seed.
set -eu

node /app/docker/wait-for-db.cjs

echo "Aplicando migrações do banco de dados..."
npx prisma migrate deploy

if [ "${RUN_SEED:-true}" = "true" ]; then
  echo "Executando seed idempotente..."
  node dist/prisma/seed.js
fi

echo "Iniciando aplicação..."
exec "$@"
