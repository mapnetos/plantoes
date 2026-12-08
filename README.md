# Sistema de Plantões

Aplicação web para substituir a planilha anual de plantões por um calendário claro e auditável.
O sistema controla o rodízio semanal entre técnicos, gera as visões mensal e anual com cores por
técnico e permite ajustes manuais sem perder o histórico.

## O que o sistema faz

- Cadastro de técnicos com nome, nome curto, setor, cor, contato e status.
- Rodízio automático semanal: uma pessoa por semana, de segunda-feira até domingo às 12h (horário configurável).
- Regra de alternância de setores: técnicos do mesmo setor não podem ocupar semanas consecutivas.
- Calendário mensal com a cor do técnico em cada dia da semana.
- Calendário anual com os 12 meses em miniaturas coloridas.
- Ajustes manuais por semana, com validação da regra de setores e restauração do rodízio.
- Cadastro de usuários com perfis **Administrador**, **Editor** e **Visualizador**.
- Auditoria de login, alterações de escala, técnicos, usuários e configurações.
- Impressão colorida do mês, do ano e da escala.
- Tema claro/escuro, layout responsivo e acessível.

## Stack

| Camada      | Tecnologia                              |
| ----------- | --------------------------------------- |
| Runtime     | Node.js 20+ (imagem Docker usa Node 22) |
| Linguagem   | TypeScript 5.9                          |
| Web         | Express 4 + EJS                         |
| Banco       | PostgreSQL 16                           |
| ORM         | Prisma 6                                |
| Sessões     | PostgreSQL (`connect-pg-simple`)        |
| Proxy/HTTPS | Caddy 2                                 |
| Container   | Docker + Docker Compose                 |

Arquitetura MVC: rotas → controllers → services → Prisma. As views EJS ficam em `views/` e os
assets em `public/`.

## Subida rápida com Docker

Pré-requisitos: Docker Engine 24+ e Docker Compose v2.

```bash
cp .env.example .env
```

Edite o `.env` e defina, no mínimo:

- `POSTGRES_PASSWORD` — senha longa e aleatória do banco.
- `DATABASE_URL` — a mesma senha na URL (`postgresql://usuario:senha@db:5432/plantoes?schema=public`).
- `SESSION_SECRET` — gere com `openssl rand -hex 32` (ou `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
- `ADMIN_PASSWORD` — senha inicial forte do administrador.
- `APP_URL` e `APP_DOMAIN` — URL/domínio públicos.
- `ACME_EMAIL` — e-mail para o certificado HTTPS do Caddy.
- `COMPANY_NAME` — nome da sua empresa.
- `COOKIE_SECURE=true` em HTTPS. Em HTTP local, use `false`.

Depois:

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f app
```

Acesse `https://seu-dominio` (ou `https://localhost` em ambiente local). O primeiro login usa
`ADMIN_EMAIL` e `ADMIN_PASSWORD`; o sistema exige a troca da senha no primeiro acesso.

Para atualizar após mudanças:

```bash
docker compose up -d --build
```

Para parar sem apagar dados:

```bash
docker compose down
```

> **Nunca** use `docker compose down -v` em produção: o `-v` remove o volume do PostgreSQL.

## Primeiro acesso e personalização

1. Entre com o administrador.
2. Troque a senha inicial.
3. Abra **Configurações** e confirme:
   - nome da empresa;
   - segunda-feira da âncora;
   - técnico que iniciou nessa data;
   - horário da passagem (padrão `12:00`);
   - regra de alternância de setores.
4. Abra **Técnicos** e substitua o cadastro provisório **“Técnico 2”** pelo nome real.
5. Revise as cores e a ordem do rodízio.
6. Confira o calendário mensal e anual.

O seed inicial cria:

- François, Técnico 2, Diniz e Rodger;
- setores `Equipe A` e `Equipe B`;
- âncora em **30/11/2026** com François;
- troca aos domingos às **12:00**.

A ordem e a âncora podem ser ajustadas em **Configurações** e **Técnicos**.

## Acesso e perfis

| Perfil        | Permissões                                                             |
| ------------- | ---------------------------------------------------------------------- |
| Administrador | Tudo: escala, técnicos, configurações, usuários e auditoria.           |
| Editor        | Técnicos, escala e ajustes manuais. Não altera usuários/configurações. |
| Visualizador  | Somente leitura.                                                       |

## Estrutura do projeto

```text
.
├── prisma/                 # schema, migrações e seed
├── public/                 # CSS, JavaScript e favicon
├── scripts/                # backup, restore e verificações locais
├── src/
│   ├── config/             # ambiente, constantes e versão
│   ├── controllers/        # entrada HTTP e renderização
│   ├── lib/                # datas, CSRF, senha, auditoria, validação
│   ├── middleware/         # sessão, segurança, autenticação, erros
│   ├── routes/             # rotas públicas, de login e da aplicação
│   ├── services/           # regras de negócio e persistência
│   └── types/              # tipos de sessão/Express
├── tests/                  # testes do rodízio e do calendário
├── views/                  # EJS (layout, parciais e páginas)
├── Dockerfile
├── docker-compose.yml
├── Caddyfile
└── docs/                   # documentação detalhada
```

## Comandos de desenvolvimento

```bash
npm install
npm run prisma:generate      # gera o Prisma Client
npm run dev                  # sobe com tsx watch
npm run typecheck            # checagem de tipos
npm run lint                 # análise estática (ESLint)
npm run check:views          # renderiza todas as views com dados fictícios
npm test                     # testes unitários
npm run build                # compila para dist/
npm start                    # executa dist/src/server.js
npm run db:seed              # executa o seed (precisa de banco)
npm run prisma:migrate       # cria/aplica migração em desenvolvimento
npm run prisma:deploy        # aplica migrações em produção
```

## Documentação

- [Arquitetura](docs/ARQUITETURA.md)
- [Instalação e configuração](docs/INSTALACAO.md)
- [Instalação no Coolify](docs/COOLIFY.md)
- [Guia de uso](docs/USO.md)
- [Regras de escala](docs/REGRAS-DE-ESCALA.md)
- [Rotas e permissões](docs/ROTAS.md)
- [Segurança](docs/SEGURANCA.md)
- [Operação e backup](docs/OPERACAO.md)
- [Desenvolvimento](docs/DESENVOLVIMENTO.md)
- [Checklist de produção](docs/CHECKLIST-PRODUCAO.md)
- [Política de segurança](SECURITY.md)
- [Changelog](CHANGELOG.md)

## Segurança em resumo

- Helmet com CSP por nonce, HSTS em produção e cabeçalhos restritivos.
- CSRF sincronizador em todos os `POST`, com validação de `Origin` e `Sec-Fetch-Site`.
- Sessão em PostgreSQL, cookie `httpOnly`, `sameSite=lax` e `secure` em produção.
- Senhas com `scrypt` (N=32768), salt aleatório e comparação em tempo constante.
- Bloqueio de conta após 5 tentativas por 15 minutos.
- RBAC por perfil, validação com Zod e auditoria de ações sensíveis.
- Container não-root, sistema de arquivos somente leitura, `cap_drop: ALL` e
  `no-new-privileges`.
- PostgreSQL sem porta publicada no host; somente o Caddy publica 80/443.

Detalhes e recomendações em [docs/SEGURANCA.md](docs/SEGURANCA.md).

## Estado da validação

O código foi validado com `lint`, `typecheck`, testes unitários, build e renderização de todas as
views. O ambiente usado no desenvolvimento não tinha Docker instalado; por isso o `Dockerfile` e o
`docker-compose.yml` foram revisados estaticamente e devem ser validados no servidor com
`docker compose build` antes da subida em produção.

## Pendências de personalização

- Nome da empresa (pode ser definido no `.env` e em **Configurações**).
- Nome real do técnico provisório **“Técnico 2”**.
- Domínio público e e-mail do ACME.
- Política interna de retenção de auditoria e backups.
