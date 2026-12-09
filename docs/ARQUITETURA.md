# Arquitetura

## Visão geral

A aplicação segue o padrão **MVC** com separação explícita entre entrada HTTP, regras de negócio e
persistência. O objetivo é manter o rodízio previsível, testável e fácil de auditar.

```text
Navegador
  │ HTTPS
  ▼
Caddy (TLS, compressão, proxy)
  │ HTTP interno :3000
  ▼
Express
  ├── middlewares globais (segurança, sessão, CSRF, autenticação)
  ├── rotas
  ├── controllers  ── validação de entrada + renderização/redirect
  ├── services     ── regras de negócio + transações
  └── Prisma       ── PostgreSQL
        │
        └── views EJS + assets estáticos
```

## Camadas

### Rotas (`src/routes`)

Definem os caminhos, métodos HTTP e permissões. Não contêm regra de negócio.

- `public.routes.ts`: saúde, `security.txt` e `robots.txt`.
- `auth.routes.ts`: login, logout e troca de senha.
- `app.routes.ts`: todo o sistema autenticado.

### Controllers (`src/controllers`)

Recebem `req`/`res`, validam dados com Zod, chamam serviços e devolvem:

- uma renderização EJS (`res.render`);
- um redirecionamento (`res.redirect`);
- um erro operacional (`AppError`).

Controllers não acessam o Prisma diretamente, com exceção de consultas triviais de apoio.

### Services (`src/services`)

Concentram as regras de negócio:

| Serviço                   | Responsabilidade                                         |
| ------------------------- | -------------------------------------------------------- |
| `rotation.service.ts`     | Cálculo puro do rodízio e validação de setores.          |
| `schedule.service.ts`     | Materialização das semanas, ajustes manuais e recálculo. |
| `settings.service.ts`     | Configuração única, âncora, branding e cache.            |
| `workSchedule.service.ts` | Escalas de horário, presets, intervalos e escala padrão. |
| `holiday.service.ts`      | CSV, CRUD de feriados e mapa de feriados por período.    |
| `ad.service.ts`           | LDAP, teste de conexão, importação e regras de grupo.    |
| `employee.service.ts`     | CRUD, ordem do rodízio e proteção da âncora.             |
| `auth.service.ts`         | Login local/AD, bloqueio, sessão e troca de senha.       |
| `user.service.ts`         | CRUD de usuários e proteção do último administrador.     |
| `audit.service.ts`        | Consulta paginada da auditoria.                          |

### Views (`views`) e assets (`public`)

EJS com `express-ejs-layouts`:

- `views/layout.ejs`: shell autenticado (sidebar, topbar, conteúdo, rodapé).
- `views/layouts/auth.ejs`: shell de login/erros não autenticados.
- `views/partials`: sidebar recolhível, topbar, tabs de configuração, popover do calendário e flash.
- `views/<domínio>`: dashboard, módulo `modules/`, calendário, técnicos, escala, feriados,
  escalas de horário, configurações, usuários, auditoria, conta, `public/` e erros.
- `views/layouts/public.ejs`: shell independente, sem sidebar/login, para o link público.
- `public/css/app.css`: design system, tema escuro, componentes do módulo e impressão.
- `public/js/app.js`: sidebar (recolher/expandir), tema, confirmações, logo/paleta, editor de
  escalas, popover do calendário, senha e impressão.

A paleta é injetada no layout como variáveis CSS (`--brand`, `--teal`, `--navy`), calculadas a partir
de `Settings.primaryColor`, `accentColor` e `sidebarColor`. A logo é servida por `/branding/logo` a
partir dos bytes armazenados no banco.

## Pipeline de uma requisição

A ordem em `src/app.ts` é intencional:

1. `securityHeaders` cria um nonce de CSP por requisição.
2. `helmetMiddleware` aplica CSP, HSTS (produção) e cabeçalhos de segurança.
3. `permissionsPolicy` desabilita APIs do navegador não usadas.
4. `compression` comprime respostas.
5. `express.static` serve CSS/JS/favicon.
6. `pino-http` registra a requisição.
7. `globalLimiter` limita 600 requisições por 15 minutos por IP.
8. `noStore` impede cache de dados autenticados.
9. Parsers de formulário/JSON com limite de 64 KB.
10. `sessionMiddleware` carrega a sessão do PostgreSQL.
11. `csrfProtection` valida `Origin`, `Sec-Fetch-Site` e o token `_csrf`.
12. `attachCurrentUser` recarrega o usuário ativo e o expõe em `req.currentUser`.
13. `attachCommonLocals` injeta helpers de data, rótulos, branding e flash nas views.
14. Rotas públicas, de autenticação e da aplicação.
15. `notFoundHandler` e `errorHandler`.

A aplicação autenticada exige `requireAuth` e `requirePasswordChanged`. Quem ainda usa senha
temporária só acessa `/conta/senha` e `/logout`.

## Modelo de dados

O schema está em `prisma/schema.prisma`.

### `User`

Contas de acesso. Campos relevantes:

- `email` único;
- `passwordHash` no formato `scrypt$N$r$p$salt$hash` (nulo para contas somente AD);
- `authSource` (`LOCAL`, `AD`), `adUsername`, `adDn`, `lastAdSyncAt`;
- `role` (`ADMIN`, `EDITOR`, `VIEWER`);
- `active`, `mustChangePassword`;
- `failedLoginCount`, `lockedUntil`, `lastLoginAt`.

### `Employee`

Técnicos do rodízio:

- `name`, `shortName`, `email`, `phone`, `sector`, `color`, `notes`;
- `rotationOrder` único (posição no ciclo);
- `active`.

Técnicos inativos permanecem no histórico, mas não entram em novas semanas.

### `Settings`

Registro único (`id = 1`):

- `companyName`, `logoData`, `logoMime`, `logoUrl`;
- `primaryColor`, `accentColor`, `sidebarColor`, `themePreset`;
- `anchorDate` (`date`, sempre segunda-feira);
- `anchorEmployeeId` (único);
- `handoffWeekday` (0=domingo … 6=sábado) e `handoffTime` (`HH:MM`, padrão `10:00`);
- `avoidSameSector`;
- `defaultScheduleId` (escala de horário padrão);
- `publicCalendarEnabled` e `publicCalendarToken` (link público somente leitura);
- campos `ad*` (URL, base DN, bind criptografado, filtro, domínio, perfil padrão e flag).

### `WorkSchedule`

Escala de horário configurável:

- `name` único, `description`, `isDefault`, `active`;
- `weekdays` (JSON com intervalos por dia 0–6);
- `holidays` (JSON com intervalos de feriado).

### `Holiday`

- `date` (`date`, único), `name`, `type`, `notes`.

### `AdGroupRule`

- `groupName` único, `role` (`ADMIN`/`EDITOR`/`VIEWER`), `priority`, `active`.

### `Assignment`

Uma semana materializada:

- `weekStart` (`date`, único, sempre segunda-feira);
- `employeeId`;
- `source` (`ROTATION` ou `MANUAL`);
- `notes`, `createdByEmail`, `updatedByEmail`.

A materialização evita recalcular toda a escala a cada acesso e preserva o histórico mesmo quando a
configuração muda.

### `AuditLog`

Trilha imutável de ações sensíveis:

- `userId`, `userEmail`, `action`, `entity`, `entityId`;
- `details` (JSON), `ip`, `userAgent`, `createdAt`.

A auditoria nunca derruba a operação principal: falhas de gravação são registradas no log da
aplicação.

## Algoritmo do rodízio

1. Os técnicos ativos são ordenados por `rotationOrder`.
2. A âncora define a data-base e o técnico que iniciou nela.
3. Para uma semana `W`, calcula-se o deslocamento em semanas entre a segunda-feira da âncora e `W`.
4. O índice é `(índiceDoÂncora + deslocamento) mod quantidadeDeAtivos`.
5. O resultado é determinístico: mesma âncora + mesma ordem = mesmo técnico.

Semanas anteriores à âncora usam módulo positivo, continuando o ciclo para trás.

### Regra de setores

Com `avoidSameSector = true`, a ordem do rodízio é validada no ciclo completo: cada técnico e o
próximo (incluindo a volta do último para o primeiro) não podem ser do mesmo setor. A comparação
ignora acentos, caixa e espaços extras.

Ajustes manuais também são validados contra as semanas vizinhas (anterior e seguinte).

## Materialização e recálculo

- `ensureRange(início, fim)` cria apenas as semanas ausentes, como `ROTATION`.
- `ensureYear(ano)` cobre todas as semanas que tocam o ano.
- `regenerateFutureRotation(hoje)` apaga apenas semanas `ROTATION` futuras; ajustes `MANUAL` são
  preservados.
- `resetYear(ano)` apaga todas as semanas do ano e recria pelo rodízio.
- `clearManualYear(ano)` apaga apenas os ajustes manuais e recria as semanas ausentes.

Cada operação de escrita relevante gera um registro de auditoria.

## Calendários

As datas de escala são **date-only** e tratadas em UTC (`YYYY-MM-DD`). Isso evita deslocamentos de
fuso ao exibir semanas.

- `getWeeksOfYear(ano)` retorna todas as segundas-feiras que tocam o ano.
- `getMonthMatrix(ano, mês)` retorna uma matriz fixa de 6 semanas, exibida de **domingo a sábado**;
  cada célula guarda a segunda-feira da sua semana de rodízio.
- O calendário mensal pinta cada dia com a cor do técnico da semana e consulta feriados/escala.
- O calendário anual reutiliza a mesma matriz em 12 miniaturas.

A passagem de plantão é calculada no fuso `APP_TIMEZONE` (padrão `America/Sao_Paulo`), usando
`handoffWeekday` e `handoffTime`.

## Sessões e autenticação

- Sessões ficam na tabela `user_sessions` (criada automaticamente pelo `connect-pg-simple`).
- O cookie é `httpOnly`, `sameSite=lax`, `secure` em produção e expira em 8 horas com renovação.
- O login regenera a sessão para evitar fixação.
- Após 5 falhas, a conta fica bloqueada por 15 minutos.
- O token CSRF é regenerado quando a sessão é recriada.

## Erros e observabilidade

- `AppError` representa erros operacionais com status e código.
- `errorHandler` registra a requisição, o usuário e o IP; em produção não expõe stack.
- Respostas HTML usam a página de erro; respostas não HTML recebem JSON.
- `pino` registra logs estruturados e redige senhas, cookies e `SESSION_SECRET`.
- `/healthz` verifica a conexão com o banco e retorna 200/503.

## Decisões de design

- **Materializar semanas** em vez de calcular tudo em tempo real: histórico estável e consultas
  simples.
- **Serviço de rodízio puro**: sem dependência de banco, coberto por testes unitários.
- **Cores por técnico**: identidade visual consistente no mês e no ano.
- **Datas date-only em UTC**: previsibilidade em qualquer fuso.
- **Configuração única**: simplifica a operação de uma equipe pequena.
- **Docker com Caddy**: HTTPS automático e banco sem exposição pública.
