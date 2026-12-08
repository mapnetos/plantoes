#!/usr/bin/env bash
# Gera um backup comprimido (formato custom do pg_dump) do banco de dados.
set -euo pipefail

cd "$(dirname "$0")/.."

mkdir -p backups
STAMP="$(date +%Y%m%d-%H%M%S)"
FILE="backups/plantoes-${STAMP}.dump"

echo "Gerando backup em ${FILE}..."
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "${FILE}"

if [ ! -s "${FILE}" ]; then
  echo "Falha: o backup ficou vazio." >&2
  rm -f "${FILE}"
  exit 1
fi

echo "Backup concluído: ${FILE} ($(du -h "${FILE}" | cut -f1))"

# Mantém os 14 backups mais recentes.
ls -1t backups/plantoes-*.dump 2>/dev/null | tail -n +15 | while read -r old; do
  echo "Removendo backup antigo: ${old}"
  rm -f "${old}"
done
