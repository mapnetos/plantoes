# Sistema de Plantões

Aplicação web para substituir a planilha anual de plantões por um calendário claro e auditável.
O sistema controla o rodízio semanal entre técnicos, gera as visões mensal e anual com cores por
técnico e permite ajustes manuais sem perder o histórico.

## O que o sistema faz

- Cadastro de técnicos com nome, nome curto, setor, cor, contato e status.
- Rodízio automático semanal, com dia e horário de passagem configuráveis (padrão: segunda às 10h).
- Regra de alternância de setores: técnicos do mesmo setor não podem ocupar semanas consecutivas.
- Calendário mensal e anual com domingo como primeira coluna, cores por técnico, feriados e expediente.
- Painel flutuante de detalhes do dia (técnico, setor, período, horário e feriado), responsivo.
- Ajustes manuais por semana, com validação da regra de setores e restauração do rodízio.
- **Módulo Plantões** com submenus para calendários, escala, feriados e escalas de horário.
- **Escalas de horário configuráveis**: modelo real (10–20 com almoço, sábado reduzido, domingo/feriado 8–12),
  24×7, comercial e estendido, com criação/edição de escalas próprias.
- **Cadastro de feriados** por CSV (`data,dia_semana,feriado,tipo`) ou manual, com filtro por ano.
- **Logo e paleta de cores configuráveis**, com presets e upload de imagem.
- **Página pública somente leitura** com link tokenizado, sem login, visão mensal e anual,
  habilitável/desabilitável nas configurações e com opção de gerar novo link.
- **Active Directory (LDAP)** opcional: importação de usuários, login pela rede, regras grupo → perfil,
  StartTLS/LDAP signing e revalidação de sessão para refletir grupos e desativação de contas.
- Cadastro de usuários com perfis **Administrador**, **Editor** e **Visualizador**.
- Auditoria de login, alterações de escala, técnicos, usuários, feriados, escalas e configurações.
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
| LDAP        | `ldapts` (Active Directory opcional)    |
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
- `AD_URL`, `AD_BASE_DN`, `AD_BIND_DN`, `AD_BIND_PASSWORD` (opcionais) — bootstrap do Active Directory;
  também pode ser configurado pela interface em **Configurações → Active Directory**.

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
   - nome da empresa, logo e paleta de cores;
   - segunda-feira da âncora;
   - técnico que iniciou nessa data;
   - dia e horário da passagem (padrão: segunda às `10:00`);
   - regra de alternância de setores.
4. Abra **Plantões → Escalas de horário** e confira o modelo real:
   - segunda a sexta: 10:00–12:00 e 14:00–20:00;
   - sábado: 08:00–12:00 e 15:00–17:00;
   - domingo e feriados: 08:00–12:00.
5. Abra **Plantões → Feriados** e importe o CSV do ano.
6. Abra **Técnicos** e substitua o cadastro provisório **“Técnico 2”** pelo nome real.
7. Revise as cores e a ordem do rodízio.
8. Confira o calendário mensal e anual.

O seed inicial cria:

- François, Técnico 2, Diniz e Rodger;
- setores `Equipe A` e `Equipe B`;
- âncora em **30/11/2026** com François;
- troca às **segundas às 10:00**;
- escala de horário **Plantão estendido (real)**;
- regras de AD `LADMI_LANSOFT` → Administrador e `n1_sustentacao` → Visualizador.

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

## Tamanho local do projeto

O diretório local pode chegar a ~400 MB, mas **quase tudo é `node_modules`** (dependências de
desenvolvimento). Ele já está no `.gitignore` e não vai para o repositório. `dist/` também é ignorado
e gerado pelo build. Para liberar espaço quando não estiver desenvolvendo:

```bash
rm -rf node_modules dist
```

Para restaurar depois:

```bash
npm ci
npm run build
```

Não há arquivos de instalação ou binários versionados no projeto.

## Documentação

- [Arquitetura](docs/ARQUITETURA.md)
- [Instalação e configuração](docs/INSTALACAO.md)
- [Instalação no Coolify](docs/COOLIFY.md)
- [Guia de uso](docs/USO.md)
- [Página pública de plantões](docs/PAGINA-PUBLICA.md)
- [Regras de escala](docs/REGRAS-DE-ESCALA.md)
- [Active Directory](docs/ACTIVE-DIRECTORY.md)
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

A versão 1.2.2 foi validada com `lint`, `typecheck`, testes unitários (rodízio, calendário,
feriados, escalas e regras de grupo), build e renderização de todas as views. O ambiente usado no
desenvolvimento não tinha Docker nem PostgreSQL disponíveis; por isso a migração
`20261209000000_branding_escalas_feriados_ad` deve ser aplicada e conferida no servidor/Coolify
(`prisma migrate deploy`) antes da validação final. A conexão real com o Active Directory depende do
acesso de rede e da senha da conta de bind.

## Pendências de personalização

- Nome da empresa (pode ser definido no `.env` e em **Configurações**).
- Nome real do técnico provisório **“Técnico 2”**.
- Domínio público e e-mail do ACME.
- Política interna de retenção de auditoria e backups.
