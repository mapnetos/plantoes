# Instalação e configuração

> Publicando em um servidor com **Coolify**? Siga o guia dedicado
> [COOLIFY.md](COOLIFY.md). Ele evita conflito com o proxy do Coolify e usa o PostgreSQL gerenciado
> pela plataforma.

## Pré-requisitos

### Produção com Docker

- Docker Engine 24+ com Compose v2.
- 1 vCPU, 1 GB de RAM e 10 GB de disco como mínimo confortável.
- Portas 80 e 443 liberadas no firewall.
- Um domínio ou subdomínio apontando para o IP do servidor (ex.: `plantoes.suaempresa.com.br`).
- Acesso SSH ao servidor.

### Desenvolvimento sem Docker

- Node.js 20.19+ (recomendado 22 LTS).
- PostgreSQL 16 local.
- npm 10+.

## Variáveis de ambiente

Copie o modelo:

```bash
cp .env.example .env
chmod 600 .env
```

O arquivo `.env` nunca deve ser versionado. O `.gitignore` já o ignora.

### Referência

| Variável                                | Obrigatória | Descrição                                                          |
| --------------------------------------- | ----------- | ------------------------------------------------------------------ |
| `NODE_ENV`                              | Sim         | `production` em produção.                                          |
| `PORT`                                  | Não         | Porta interna da aplicação. Padrão `3000`.                         |
| `APP_URL`                               | Sim         | URL pública sem barra final. Usada em links e `security.txt`.      |
| `APP_NAME`                              | Não         | Nome curto do sistema. Padrão `Plantões`.                          |
| `COMPANY_NAME`                          | Não         | Nome inicial da empresa (depois editável em Configurações).        |
| `APP_TIMEZONE`                          | Não         | Fuso da operação. Padrão `America/Sao_Paulo`.                      |
| `POSTGRES_DB`                           | Sim         | Nome do banco.                                                     |
| `POSTGRES_USER`                         | Sim         | Usuário do banco.                                                  |
| `POSTGRES_PASSWORD`                     | Sim         | Senha forte do banco.                                              |
| `DATABASE_URL`                          | Sim         | URL completa do PostgreSQL. No Compose, use o host `db`.           |
| `SESSION_SECRET`                        | Sim         | Segredo aleatório com 32+ caracteres.                              |
| `COOKIE_SECURE`                         | Recomendado | `true` em HTTPS; `false` apenas em HTTP local.                     |
| `TRUST_PROXY`                           | Não         | Número de proxies confiáveis. Com Caddy, `1`.                      |
| `LOG_LEVEL`                             | Não         | `fatal`, `error`, `warn`, `info`, `debug`, `trace` ou `silent`.    |
| `ADMIN_EMAIL`                           | Sim         | E-mail do administrador inicial.                                   |
| `ADMIN_PASSWORD`                        | Sim         | Senha inicial forte (mínimo 12 caracteres, letra e número).        |
| `SEED_ANCHOR_DATE`                      | Não         | Segunda-feira âncora inicial. Padrão `2026-11-30`.                 |
| `SEED_TECH_1_NAME` … `SEED_TECH_4_NAME` | Não         | Nomes iniciais dos técnicos.                                       |
| `SEED_SECTOR_A`, `SEED_SECTOR_B`        | Não         | Setores iniciais.                                                  |
| `APP_DOMAIN`                            | Sim (Caddy) | Domínio usado pelo Caddy. Em local, `localhost`.                   |
| `ACME_EMAIL`                            | Sim (Caddy) | E-mail para o certificado HTTPS.                                   |
| `RUN_SEED`                              | Não         | Executa o seed idempotente no start. Padrão `true`.                |
| `AD_URL`                                | Não         | Bootstrap do LDAP (ex.: `ldap://192.168.254.200:389`).             |
| `AD_BASE_DN`                            | Não         | Base DN para busca de usuários.                                    |
| `AD_BIND_DN`                            | Não         | Conta de serviço para leitura do AD.                               |
| `AD_BIND_PASSWORD`                      | Não         | Senha da conta de bind (criptografada no banco pelo seed).         |
| `AD_LOGIN_DOMAIN`                       | Não         | Domínio para montar e-mails sem `mail`.                            |
| `AD_USER_DN_TEMPLATE`                   | Não         | Template alternativo de DN do usuário.                             |
| `AD_USER_FILTER`                        | Não         | Filtro LDAP de usuários.                                           |
| `AD_SESSION_REVALIDATE_MINUTES`         | Não         | Revalida sessão AD (grupos/desativação). Padrão `5`; `0` = sempre. |

> A senha do banco precisa estar codificada na URL. Se ela contiver `@`, `:`, `/`, `?`, `#` ou
> `%`, use caracteres seguros ou codifique com `encodeURIComponent`.
>
> Exemplo de geração de segredo:
>
> ```bash
> openssl rand -hex 32
> # ou
> node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
> ```

### Active Directory

A integração é opcional. Configure preferencialmente pela interface em
**Configurações → Active Directory**, que permite testar a conexão e importar usuários. As variáveis
`AD_*` servem como bootstrap inicial; veja [ACTIVE-DIRECTORY.md](ACTIVE-DIRECTORY.md).

A aplicação precisa alcançar o controlador de domínio na porta 389 ou 636. O container não usa
`host.docker.internal` por padrão; informe o IP/hostname acessível a partir da rede Docker.
Em `ldap://` o sistema faz **StartTLS** antes do bind, atendendo à exigência de integridade do
Active Directory; em `ldaps://` usa TLS desde o início.
Se o teste retornar `EHOSTUNREACH`, não há rota entre o servidor da aplicação e o AD: configure
VPN/rota/firewall ou execute a aplicação na mesma rede do domínio. Detalhes em
[ACTIVE-DIRECTORY.md](ACTIVE-DIRECTORY.md#conectividade-de-rede).

## Produção com Docker

### 1. Preparar o diretório

```bash
git clone <seu-repositorio> plantoes
cd plantoes
cp .env.example .env
chmod 600 .env
```

Edite o `.env` com os valores reais. Um exemplo mínimo:

```env
NODE_ENV=production
PORT=3000
APP_URL=https://plantoes.suaempresa.com.br
APP_DOMAIN=plantoes.suaempresa.com.br
ACME_EMAIL=ti@suaempresa.com.br

POSTGRES_DB=plantoes
POSTGRES_USER=plantoes
POSTGRES_PASSWORD=uma-senha-longa-e-aleatoria
DATABASE_URL=postgresql://plantoes:uma-senha-longa-e-aleatoria@db:5432/plantoes?schema=public

SESSION_SECRET=cole-aqui-o-segredo-de-64-caracteres
COOKIE_SECURE=true
TRUST_PROXY=1

COMPANY_NAME=Sua Empresa
ADMIN_EMAIL=admin@suaempresa.com.br
ADMIN_PASSWORD=uma-senha-inicial-forte-123
SEED_ANCHOR_DATE=2026-11-30
RUN_SEED=true
```

### 2. Validar a configuração do Compose

```bash
docker compose config
```

Esse comando mostra o arquivo final com as variáveis resolvidas e falha se faltar uma variável
obrigatória.

### 3. Subir os containers

```bash
docker compose up -d --build
```

O que acontece:

1. O PostgreSQL inicia e fica saudável.
2. A aplicação espera o banco, aplica `prisma migrate deploy` e executa o seed.
3. A aplicação sobe em `:3000` (não publicada no host).
4. O Caddy publica 80/443 e obtém o certificado HTTPS.

Acompanhe:

```bash
docker compose ps
docker compose logs -f app
docker compose logs -f caddy
```

### 4. Primeiro acesso

Acesse `https://plantoes.suaempresa.com.br`.

- E-mail: valor de `ADMIN_EMAIL`.
- Senha: valor de `ADMIN_PASSWORD`.
- O sistema obriga a troca da senha no primeiro acesso.

Depois, revise **Configurações** e **Técnicos**, especialmente o nome provisório **“Técnico 2”**.

### 5. DNS e firewall

- Crie um registro `A` (ou `AAAA`) do domínio para o IP do servidor.
- Libere 80 e 443. O Caddy precisa da porta 80 para o desafio ACME e para redirecionar para HTTPS.
- Não publique a porta 3000 nem a 5432.

## Desenvolvimento local sem Docker

### 1. Banco

Crie um banco e um usuário no PostgreSQL local:

```sql
CREATE USER plantoes WITH PASSWORD 'senha-local';
CREATE DATABASE plantoes OWNER plantoes;
```

### 2. Ambiente

Crie `.env` com `DATABASE_URL` apontando para `localhost`:

```env
NODE_ENV=development
PORT=3000
APP_URL=http://localhost:3000
DATABASE_URL=postgresql://plantoes:senha-local@localhost:5432/plantoes?schema=public
SESSION_SECRET=dev-only-insecure-secret-change-me-please-32chars
COOKIE_SECURE=false
TRUST_PROXY=0
ADMIN_EMAIL=admin@plantoes.local
ADMIN_PASSWORD=TroqueEstaSenha!2026
COMPANY_NAME=Minha Empresa
```

### 3. Dependências e banco

```bash
npm install
npm run prisma:generate
npm run prisma:migrate
npm run db:seed
npm run dev
```

Acesse `http://localhost:3000`.

> Em `development`, o cookie não exige HTTPS. Nunca use `COOKIE_SECURE=false` em produção.

### 4. Testes e build

```bash
npm run typecheck
npm test
npm run check:views
npm run build
```

## HTTPS local com Docker

Com `APP_DOMAIN=localhost`, o Caddy usa sua autoridade certificadora interna. O navegador pode
pedir confiança no certificado local.

Para confiar no certificado:

```bash
docker compose exec caddy caddy trust
```

Depois acesse `https://localhost`.

Se preferir HTTP puro em ambiente local, use o modo de desenvolvimento (`npm run dev`) em vez do
Compose, ou ajuste o Caddyfile para `:80` e defina `COOKIE_SECURE=false`. Nunca faça isso em
produção.

## Atualização

```bash
git pull
docker compose up -d --build
docker compose logs -f app
```

As migrações pendentes são aplicadas automaticamente pelo entrypoint. O seed é idempotente e não
sobrescreve dados existentes.

## Backup antes de atualizar

```bash
./scripts/backup.sh
# ou, no PowerShell:
.\scripts\backup.ps1
```

Consulte [OPERACAO.md](OPERACAO.md).

## Problemas comuns

### “Configuração de ambiente inválida”

Alguma variável obrigatória está ausente ou inválida. Rode `docker compose config` e confira o
`.env`. Em produção, `SESSION_SECRET` precisa ter 32+ caracteres, `DATABASE_URL` não pode conter
`TROQUE...`, e `ADMIN_PASSWORD` não pode ser a senha padrão nem um valor de exemplo.

### “Banco indisponível após N tentativas”

- Confira `docker compose logs db`.
- Verifique se `POSTGRES_PASSWORD` e `DATABASE_URL` usam a mesma senha.
- Em produção, o host da URL deve ser `db`.
- Se o volume foi criado com outra senha, o PostgreSQL mantém a senha antiga. Nesse caso, restaure
  o backup ou recrie o volume conscientemente.

### Caddy não obtém certificado

- O DNS já aponta para o servidor?
- As portas 80 e 443 estão liberadas?
- `APP_DOMAIN` está correto e sem `https://`?
- Veja `docker compose logs caddy`.

### Login redireciona sem parar ou cookie não persiste

- `COOKIE_SECURE=true` exige HTTPS.
- `APP_URL` deve ser a URL real.
- `TRUST_PROXY=1` com Caddy.
- Verifique se o navegador está aceitando cookies do domínio.

### Aplicação sobe mas o CSS não carrega

- Confirme que `public/` foi copiado para a imagem.
- Verifique o console do navegador e a CSP.
- Em desenvolvimento, confirme `http://localhost:3000/css/app.css`.

### Erro de migração

```bash
docker compose logs app
docker compose exec app npx prisma migrate status
```

Não edite migrações já aplicadas. Crie uma nova migração em desenvolvimento.

### Precisa redefinir a senha do administrador

Use a interface **Usuários** com outro administrador. Se não houver outro acesso, crie um script
temporário com Prisma ou restaure um backup; nunca edite o hash manualmente no banco.

## Validação antes de publicar

- [ ] `.env` com permissão `600` e fora do versionamento.
- [ ] Senhas do banco, sessão e administrador trocadas.
- [ ] `APP_URL`, `APP_DOMAIN` e DNS corretos.
- [ ] `COOKIE_SECURE=true`.
- [ ] Backup inicial e teste de restauração.
- [ ] Firewall liberando apenas 22, 80 e 443.
- [ ] Acesso ao banco restrito à rede interna do Compose.
- [ ] Primeiro login e troca de senha concluídos.
- [ ] Nome da empresa e técnico 2 atualizados.
- [ ] Calendário mensal e anual conferidos.
