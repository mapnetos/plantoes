# Operação

Guia do dia a dia em produção: subir, acompanhar, atualizar, fazer backup e restaurar.

## Comandos essenciais

```bash
# Subir/atualizar
docker compose up -d --build

# Estado dos containers
docker compose ps

# Logs
docker compose logs -f app
docker compose logs -f db
docker compose logs -f caddy

# Reiniciar a aplicação
docker compose restart app

# Parar sem apagar dados
docker compose down
```

> **Nunca** use `docker compose down -v` em produção. O `-v` remove o volume `db-data` e **apaga o
> banco**.

## Saúde do sistema

### Healthcheck

```bash
curl -fsS https://seu-dominio/healthz
# {"status":"ok","uptime":123,"timestamp":"..."}
```

Retorna `503` se o banco estiver indisponível.

### Containers

```bash
docker compose ps
```

Esperado: `db` saudável, `app` em execução e `caddy` em execução.

## Backup

O backup usa `pg_dump` no formato custom (comprimido).

### Linux/macOS

```bash
./scripts/backup.sh
```

Gera `backups/plantoes-AAAAMMDD-HHMMSS.dump` e mantém os **14 mais recentes**.

### Windows (PowerShell)

```powershell
.\scripts\backup.ps1
```

Se a execução de scripts estiver bloqueada:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\backup.ps1
```

### Boas práticas

- Faça backup antes de cada atualização.
- Copie os backups para outro local (storage externo, S3, etc.).
- Teste a restauração periodicamente.
- Proteja os backups: contêm dados de pessoal e de escala.
- Defina retenção conforme a política interna.

### Backup manual sem script

```bash
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' \
  > backups/manual.dump
```

## Restauração

### Linux/macOS

```bash
./scripts/restore.sh backups/plantoes-20261208-120000.dump
```

### Windows

```powershell
.\scripts\restore.ps1 backups\plantoes-20261208-120000.dump
```

O script pede confirmação (`restaurar`). Depois:

```bash
docker compose restart app
```

> A restauração substitui os dados atuais. Faça um backup do estado atual antes.

### Restauração manual

```bash
docker compose exec -T db sh -c \
  'pg_restore --clean --if-exists --no-owner --no-acl -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < backups/arquivo.dump
```

## Atualização de versão

```bash
# 1. Backup
./scripts/backup.sh

# 2. Atualizar código
git pull

# 3. Rebuild e subir
docker compose up -d --build

# 4. Acompanhar
docker compose logs -f app
```

O entrypoint:

1. espera o banco;
2. aplica `prisma migrate deploy`;
3. executa o seed idempotente (se `RUN_SEED=true`);
4. inicia a aplicação.

O seed **não** sobrescreve dados existentes.

## Migrações

```bash
# Ver status
docker compose exec app npx prisma migrate status

# Aplicar manualmente (normalmente o entrypoint já faz)
docker compose exec app npx prisma migrate deploy
```

Nunca edite uma migração já aplicada. Crie uma nova em desenvolvimento.

## Seed

O seed cria, se ainda não existirem:

- usuário administrador (`ADMIN_EMAIL`);
- 4 técnicos iniciais;
- configuração da escala (âncora, técnicos, segunda às 10:00, alternância de setores);
- escala de horário padrão (modelo real);
- regras iniciais de grupos do Active Directory.

Para rodar manualmente:

```bash
docker compose exec app node dist/prisma/seed.js
```

Para desabilitar no start:

```env
RUN_SEED=false
```

## Logs

- `app`: requisições, erros, migrações e seed.
- `db`: inicialização e conexões.
- `caddy`: certificados e proxy.

Ajuste o nível com `LOG_LEVEL` (`info` em produção; `debug` para investigar).

Exemplos:

```bash
docker compose logs -f --tail=200 app
docker compose logs app | grep -i error
```

## Monitoramento recomendado

- Uptime de `/healthz`.
- Espaço em disco do volume do Postgres.
- Uso de CPU/memória dos containers.
- Alertas para `LOGIN_FAILED` e `ACCOUNT_LOCKED` na auditoria.
- Validade do certificado (Caddy renova automaticamente).

## Manutenção do banco

### Sessões antigas

O `connect-pg-simple` remove sessões expiradas periodicamente. Para forçar:

```sql
DELETE FROM user_sessions WHERE expire < now();
```

### Auditoria

Defina uma política de retenção. Exemplo (ajuste conforme a necessidade):

```sql
DELETE FROM "AuditLog" WHERE "createdAt" < now() - interval '365 days';
```

Faça backup antes de qualquer limpeza.

## Recuperação de desastres

1. Provisione o servidor e instale Docker/Compose.
2. Clone o projeto e crie o `.env` com os **mesmos segredos** (ou novos, se necessário).
3. Suba o banco: `docker compose up -d db`.
4. Restaure o backup mais recente.
5. Suba a aplicação: `docker compose up -d app caddy`.
6. Valide `/healthz`, login e calendário.

Se os segredos mudarem, sessões antigas deixam de valer (usuários precisam logar novamente) e as
senhas continuam funcionando (o hash não depende do `SESSION_SECRET`).

## Reset de senha do administrador

Se houver outro admin, use **Usuários → Redefinir senha**.

Se não houver acesso, crie um script temporário com Prisma para gerar um hash e atualizar o usuário.
**Não** edite o hash manualmente sem gerar com o mesmo algoritmo (`scrypt$...`).

Exemplo de script temporário (execute no container e remova depois):

```js
// reset-admin.cjs
const { PrismaClient } = require("@prisma/client");
const { hashPassword } = require("./dist/src/lib/password");

(async () => {
  const prisma = new PrismaClient();
  const email = process.argv[2];
  const novaSenha = process.argv[3];
  await prisma.user.update({
    where: { email },
    data: {
      passwordHash: await hashPassword(novaSenha),
      mustChangePassword: true,
      failedLoginCount: 0,
      lockedUntil: null,
      active: true,
    },
  });
  await prisma.$disconnect();
  console.log("Senha redefinida. Troque no próximo acesso.");
})();
```

```bash
docker compose cp reset-admin.cjs app:/app/reset-admin.cjs
docker compose exec app node reset-admin.cjs admin@suaempresa.com.br "NovaSenhaForte123"
docker compose exec app rm /app/reset-admin.cjs
```

## Checklist rápido de incidente

- [ ] `/healthz` responde?
- [ ] `docker compose ps` mostra os três containers?
- [ ] Logs do `app` mostram erro claro?
- [ ] O banco tem espaço em disco?
- [ ] O certificado está válido?
- [ ] Há backup recente?

Consulte também [INSTALACAO.md](INSTALACAO.md) e [SEGURANCA.md](SEGURANCA.md).
