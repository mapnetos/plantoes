# Instalação no Coolify

Este guia mostra como publicar o sistema de plantões em um servidor com **Coolify v4**.

O caminho recomendado é:

```text
Coolify
├── PostgreSQL 16 (recurso de banco do Coolify)
└── Aplicação (Git + Dockerfile)
      └── domínio HTTPS gerenciado pelo proxy do Coolify
```

> **Não use o `docker-compose.yml` padrão no Coolify.** Ele sobe um Caddy nas portas 80/443, que
> conflita com o proxy do Coolify. Para o modo Compose, use o arquivo
> [`docker-compose.coolify.yml`](../docker-compose.coolify.yml), explicado no final.

## Por que esse caminho

- O Coolify já fornece proxy reverso e certificado HTTPS; o Caddy é redundante.
- O banco como recurso do Coolify ganha volume persistente, healthcheck e **backup agendado**.
- O Dockerfile do projeto já compila, aplica migrações e executa o seed no start.
- A aplicação recebe as variáveis diretamente do Coolify, sem depender de um `.env` versionado.

## Pré-requisitos

- Coolify instalado e acessível (ex.: `https://coolify.seudominio.com`).
- Servidor com Docker e portas 80/443 liberadas.
- Domínio ou subdomínio apontando para o servidor (ex.: `plantoes.seudominio.com`).
- Repositório Git com o projeto (GitHub, GitLab, Gitea ou Bitbucket).
- Acesso ao painel do Coolify com permissão de administrador.

## Passo 0 — Colocar o projeto em um repositório Git

O Coolify faz deploy a partir de um repositório. Se o projeto ainda não estiver no Git:

```powershell
cd "D:\Projetos\5 - HTML\PLANTOES"
git init
git add .
git commit -m "Sistema de plantões"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/plantoes.git
git push -u origin main
```

Antes do commit, confirme que o `.env` **não** será enviado:

```powershell
git status
```

O `.gitignore` já ignora `.env`, `node_modules` e `dist`. Se o repositório for privado, conecte-o
ao Coolify por **GitHub App** ou **Deploy Key**.

## Passo 1 — Criar o PostgreSQL no Coolify

1. Abra o projeto e o ambiente desejados (ex.: `Produção`).
2. Selecione **+ New** → **Database** → **PostgreSQL**.
3. Escolha o mesmo **servidor** e **destino/rede** em que a aplicação vai rodar. Isso é obrigatório
   para que a URL interna do banco funcione.
4. Revise as credenciais geradas e o volume persistente.
5. Selecione **Start** e aguarde o status **Running/Healthy**.
6. Abra **General** e copie a **Internal URL** (algo como
   `postgresql://postgres:SENHA@postgresql-xxxx:5432/postgres`).

> **Não use `localhost`.** A aplicação vai conectar pelo nome do container do banco na rede interna
> do Coolify.

### Ajustar a URL para o Prisma

O Prisma precisa do parâmetro `schema=public`. Se a URL interna não tiver query string, acrescente:

```text
?schema=public
```

Se já houver parâmetros (ex.: `?sslmode=disable`), use `&`:

```text
...?sslmode=disable&schema=public
```

### Ativar backup do banco

No recurso do PostgreSQL:

1. Abra **Backups**.
2. Selecione **+ Add** e escolha uma frequência (ex.: `daily`).
3. Defina retenção (**Backups to keep** / **Days to keep**).
4. Configure um storage S3-compatível se quiser cópia fora do servidor.
5. Rode **Back up now** e confirme que o arquivo foi gerado.

> Os scripts `scripts/backup.sh` e `scripts/restore.sh` são para o deploy com Docker Compose
> tradicional. No Coolify, use a tela **Backups** do banco.

## Passo 2 — Criar a aplicação

1. No mesmo projeto/ambiente, selecione **+ New** → **Application**.
2. Conecte o repositório Git:
   - **Public Repository**: cole a URL HTTPS e use **Check Repository**;
   - **Private Repository (GitHub App)**: autorize o repositório;
   - **Deploy Key**: cadastre a chave no provedor.
3. Escolha a branch (`main`).
4. Em **Build Pack** / **Build strategy**, selecione **Dockerfile**.
5. Configure:
   - **Base Directory**: `/`
   - **Dockerfile Location**: `/Dockerfile`
6. Em **Ports Exposes**, informe `3000`.
7. Salve.

O Dockerfile do projeto:

- instala as dependências;
- gera o Prisma Client;
- compila o TypeScript;
- no start, espera o banco, aplica `prisma migrate deploy` e executa o seed.
- expõe a porta `3000` e define um `HEALTHCHECK` próprio.

> O `prisma` está intencionalmente em `dependencies` (não em `devDependencies`) para que as
> migrações funcionem na imagem de produção.

## Passo 3 — Configurar o domínio

1. Abra **Domains**.
2. Selecione **Add domain**.
3. Preencha:
   - **Protocol**: `https`
   - **Domain**: `plantoes.seudominio.com`
   - **Port**: `3000` (ou deixe vazio, pois `Ports Exposes` já é 3000)
4. Salve e faça o deploy.

Antes, o DNS do domínio precisa apontar para o servidor do Coolify (registro `A`/`AAAA`). O
certificado é emitido automaticamente pelo proxy.

> Em testes rápidos, o Coolify pode gerar um domínio `sslip.io`, mas ele fica em HTTP. Para
> produção e para o cookie seguro, use um domínio real com HTTPS.

## Passo 4 — Variáveis de ambiente

Abra **Environment Variables** → **Developer view** e cole o conteúdo abaixo, trocando os valores.

```dotenv
NODE_ENV=production
PORT=3000
APP_NAME=Plantões
COMPANY_NAME=Sua Empresa
APP_URL=https://plantoes.seudominio.com
APP_TIMEZONE=America/Sao_Paulo

DATABASE_URL=postgresql://postgres:SENHA_DO_BANCO@postgresql-xxxx:5432/postgres?schema=public

SESSION_SECRET=COLE_UM_SEGREDO_ALEATORIO_DE_64_CARACTERES
COOKIE_SECURE=true
TRUST_PROXY=1
LOG_LEVEL=info

ADMIN_EMAIL=admin@seudominio.com
ADMIN_PASSWORD=UMA_SENHA_INICIAL_FORTE_123
SEED_ANCHOR_DATE=2026-11-30
SEED_TECH_1_NAME=François
SEED_TECH_2_NAME=Técnico 2
SEED_TECH_3_NAME=Diniz
SEED_TECH_4_NAME=Rodger
SEED_SECTOR_A=Equipe A
SEED_SECTOR_B=Equipe B
RUN_SEED=true

# Opcional: bootstrap do Active Directory (pode ser feito depois na interface)
# AD_URL=ldap://192.168.254.200:389
# AD_BASE_DN=DC=lansoft,DC=local
# AD_BIND_DN=lansoft\administrator
# AD_BIND_PASSWORD=senha-da-conta-de-servico
# AD_LOGIN_DOMAIN=lansoft.local
# AD_SESSION_REVALIDATE_MINUTES=5
```

> **Active Directory:** o container precisa alcançar o controlador de domínio na porta 389/636.
> Em `ldap://` o sistema faz **StartTLS** antes do bind (necessário para o LDAP signing do AD);
> em `ldaps://` usa TLS direto. Prefira configurar pela interface em
> **Configurações → Active Directory**, onde é possível testar a conexão e importar os usuários. Se o teste retornar `EHOSTUNREACH`, o servidor do Coolify não
> tem rota até o IP privado do AD; configure VPN/rota/firewall ou use um endpoint LDAPS acessível.
> Detalhes em [ACTIVE-DIRECTORY.md](ACTIVE-DIRECTORY.md#conectividade-de-rede).

### O que cada grupo faz

| Variável                         | Observação                                                        |
| -------------------------------- | ----------------------------------------------------------------- |
| `NODE_ENV=production`            | Ativa HSTS, cookie seguro por padrão e validações de produção.    |
| `PORT=3000`                      | Porta interna que o Coolify deve usar.                            |
| `APP_URL`                        | URL pública exata, com `https` e **sem barra final**.             |
| `DATABASE_URL`                   | **Internal URL** do PostgreSQL do Coolify + `?schema=public`.     |
| `SESSION_SECRET`                 | Gere com `openssl rand -hex 32`. Não use valor de exemplo.        |
| `COOKIE_SECURE=true`             | Exige HTTPS; correto atrás do proxy do Coolify.                   |
| `TRUST_PROXY=1`                  | Um proxy (Traefik do Coolify). Com Cloudflare na frente, use `2`. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Primeiro acesso. O sistema obriga a troca da senha.               |
| `SEED_*`                         | Dados iniciais do seed. Ajuste o nome real do “Técnico 2”.        |
| `RUN_SEED=true`                  | Necessário no **primeiro** deploy para criar o administrador.     |

### Variáveis que **não** são necessárias

Não configure no Coolify:

- `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` — o banco é gerenciado pelo Coolify;
- `APP_DOMAIN`, `ACME_EMAIL` — são usados apenas pelo Caddy do compose tradicional;
- `DATABASE_URL` com host `db` — no Coolify, use a URL interna do recurso PostgreSQL.

### Gerar o segredo

```bash
openssl rand -hex 32
```

Ou, no PowerShell:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

O Coolify também permite marcar a variável como **Locked** para ocultar o valor. Faça isso com
`SESSION_SECRET`, `ADMIN_PASSWORD` e `DATABASE_URL`.

> Em produção, o app recusa `SESSION_SECRET`, `ADMIN_PASSWORD` ou `DATABASE_URL` que contenham
> palavras de exemplo como `TROQUE`. Isso evita subir com placeholders.

## Passo 5 — Healthcheck

O Dockerfile já define:

```dockerfile
HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/healthz').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
```

No Coolify:

- **Recomendado**: deixe o **Healthcheck** do painel **desabilitado**. Assim o Coolify usa o
  `HEALTHCHECK` da imagem, que funciona sem `curl`/`wget`.
- Se habilitar o Healthcheck do painel, ele **substitui** o da imagem e exige `curl` ou `wget`
  dentro do container. A imagem `node:22-bookworm-slim` não os inclui; nesse caso, use um
  healthcheck do tipo **CMD** com Node ou instale `curl` na imagem.

Configuração equivalente, se preferir o painel:

- Tipo: **HTTP**
- Host: `localhost`
- Port: `3000`
- Path: `/healthz`
- Interval: `30`
- Timeout: `5`
- Retries: `3`
- Start period: `25`

## Passo 6 — Deploy e primeiro acesso

1. Selecione **Deploy**.
2. Acompanhe **Deployment Logs**. Você deve ver:
   - build das etapas do Dockerfile;
   - `Banco de dados disponível.`;
   - `Aplicando migrações do banco de dados...`;
   - seed do administrador/técnicos;
   - `Iniciando aplicação...`.
3. Abra o domínio configurado.
4. Entre com `ADMIN_EMAIL` e `ADMIN_PASSWORD`.
5. O sistema exige a troca da senha no primeiro acesso.
6. Abra **Configurações** e **Técnicos** para revisar:
   - nome da empresa, logo e paleta;
   - âncora do rodízio (`2026-11-30`);
   - dia/horário da passagem (padrão segunda às `10:00`);
   - nome real do “Técnico 2”;
   - escala de horário padrão;
   - feriados do ano;
   - cores e ordem.

## Passo 7 — Depois do primeiro deploy

1. Confirme que o login e os calendários funcionam.
2. Ative o backup agendado do PostgreSQL.
3. Opcionalmente, defina `RUN_SEED=false` e redeploy para reduzir o trabalho de start. O seed é
   idempotente, mas não precisa rodar em toda subida.
4. Revise os usuários e remova contas de teste.
5. Configure monitoramento/alertas no Coolify.

## Atualizações

Com **Auto Deploy** habilitado, cada push na branch configurada dispara um novo deploy. O
entrypoint aplica as migrações pendentes automaticamente.

Fluxo recomendado:

```bash
git add .
git commit -m "Ajuste na escala"
git push
```

Depois, acompanhe o deploy no Coolify. Para atualizar sem cache:

```text
Redeploy (without cache)
```

> Antes de atualizar, gere um backup do banco em **Backups → Back up now**.

## Migrações e múltiplas réplicas

O entrypoint roda `prisma migrate deploy` no start. Isso é seguro com **uma instância**. Se um dia
você escalar a aplicação para várias réplicas, mova a migração para um comando de
pré-deploy/Job único e desative a execução automática, para evitar corrida entre containers.

## Troubleshooting

### “No available server”

- A aplicação está rodando? Veja **Runtime Logs**.
- O processo escuta em `0.0.0.0:3000`? O projeto já faz isso.
- **Ports Exposes** está `3000`?
- O domínio aponta para a porta interna correta (`3000`)?
- O healthcheck está passando? Veja **Terminal** e execute:
  `node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>console.log(r.status))"`.

### Erro de conexão com o banco

- A `DATABASE_URL` é a **Internal URL** do PostgreSQL do Coolify?
- O host não é `localhost` nem `db`?
- O banco está no mesmo **destino/rede** da aplicação?
- A URL termina com `?schema=public`?
- O banco está **Running/Healthy**?

### “Configuração de ambiente inválida”

Alguma variável obrigatória está ausente ou inválida. Verifique:

- `SESSION_SECRET` com 32+ caracteres e sem `TROQUE`;
- `ADMIN_PASSWORD` sem `TROQUE`;
- `DATABASE_URL` sem `TROQUE`;
- `APP_URL` com URL válida (`https://...`).

### Login não persiste / volta para a tela de login

- `COOKIE_SECURE=true` exige HTTPS. Use o domínio real, não `http://`.
- `APP_URL` deve ser exatamente a URL acessada.
- `TRUST_PROXY=1` (ou `2` com Cloudflare).
- Verifique se o navegador aceita cookies do domínio.

### Migration falhou

- Veja os logs do deploy.
- Confirme que `prisma` está em `dependencies` (já está).
- Confirme que a imagem copiou `prisma/migrations`.
- Rode o deploy novamente após corrigir a `DATABASE_URL`.

### Container “unhealthy”

- Se o Healthcheck do painel estiver habilitado, ele pode estar tentando usar `curl`/`wget`, que
  não existem na imagem. Desabilite o Healthcheck do painel ou use um CMD com Node.
- Verifique se o banco responde e se as migrações concluíram.

## Alternativa — Docker Compose no Coolify

Use esta rota apenas se quiser um único recurso Compose com app + banco. O arquivo
`docker-compose.coolify.yml` já vem sem Caddy.

1. **+ New** → **Application** → repositório Git.
2. **Build strategy**: **Docker Compose**.
3. **Base Directory**: `/`.
4. **Docker Compose Location**: `/docker-compose.coolify.yml`.
5. Em **Domains**, adicione o domínio escolhendo o serviço **app** e a porta **3000**:
   `https://plantoes.seudominio.com:3000`.
6. Em **Environment Variables**, defina:
   - `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`;
   - `DATABASE_URL=postgresql://USUARIO:SENHA@db:5432/BANCO?schema=public`;
   - `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `COMPANY_NAME`, `APP_URL`;
   - `COOKIE_SECURE=true`, `TRUST_PROXY=1`, `RUN_SEED=true`;
   - `SEED_*` se quiser mudar os nomes iniciais.
7. **Deploy**.

Nesse modo:

- o banco é o serviço `db` do compose, com volume próprio;
- o Coolify **não** gerencia backup automático do banco do compose; configure uma rotina própria
  ou use o PostgreSQL gerenciado do Coolify na rota recomendada;
- não publique `ports:` para o banco;
- não suba o Caddy.

## Checklist rápido

- [ ] Repositório Git com o projeto.
- [ ] PostgreSQL criado no mesmo destino/rede.
- [ ] `DATABASE_URL` = Internal URL + `?schema=public`.
- [ ] Aplicação com Build Pack **Dockerfile**, Base `/`, Dockerfile `/Dockerfile`.
- [ ] **Ports Exposes** = `3000`.
- [ ] Domínio `https://...` configurado.
- [ ] Variáveis de produção definidas (sem placeholders).
- [ ] `COOKIE_SECURE=true` e `TRUST_PROXY=1`.
- [ ] Healthcheck do painel desabilitado (usa o da imagem) ou CMD com Node.
- [ ] Deploy concluído com migrações e seed.
- [ ] Primeiro login e troca de senha.
- [ ] Backup do PostgreSQL agendado.
- [ ] “Técnico 2” renomeado.

Consulte também [INSTALACAO.md](INSTALACAO.md), [OPERACAO.md](OPERACAO.md) e
[SEGURANCA.md](SEGURANCA.md). Para publicar no Coolify, use [COOLIFY.md](COOLIFY.md).
