#!/usr/bin/env bash
# Restaura um backup gerado por scripts/backup.sh.
set -euo pipefail

cd "$(dirname "$0")/.."

FILE="${1:-}"
if [ -z "${FILE}" ] || [ ! -f "${FILE}" ]; then
  echo "Uso: ./scripts/restore.sh backups/plantoes-AAAAMMDD-HHMMSS.dump" >&2
  exit 1
fi

echo "ATENÇÃO: a restauração substitui os dados atuais do banco."
printf 'Digite "restaurar" para continuar: '
read -r ANSWER
if [ "${ANSWER}" != "restaurar" ]; then
  echo "Operação cancelada."
  exit 1
fi

echo "Restaurando ${FILE}..."
docker compose exec -T db sh -c \
  'pg_restore --clean --if-exists --no-owner --no-acl -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < "${FILE}"

echo "Restauração concluída. Reinicie a aplicação: docker compose restart app"
