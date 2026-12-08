# Desenvolvimento

Guia para evoluir o sistema com segurança e consistência.

## Requisitos

- Node.js 20.19+ (recomendado 22 LTS).
- PostgreSQL 16 local (ou via Docker).
- npm 10+.

## Preparação

```bash
npm install
cp .env.example .env
# ajuste DATABASE_URL para localhost e COOKIE_SECURE=false
npm run prisma:generate
npm run prisma:migrate
npm run db:seed
npm run dev
```

Acesse `http://localhost:3000`.

## Scripts

| Script                    | O que faz                                          |
| ------------------------- | -------------------------------------------------- |
| `npm run dev`             | Sobe com `tsx watch` (hot reload).                 |
| `npm run build`           | Limpa `dist/` e compila com `tsconfig.build.json`. |
| `npm start`               | Executa `dist/src/server.js`.                      |
| `npm run typecheck`       | `tsc --noEmit`.                                    |
| `npm test`                | Testes unitários (Vitest).                         |
| `npm run test:watch`      | Testes em watch.                                   |
| `npm run check:views`     | Renderiza todas as views com dados fictícios.      |
| `npm run lint`            | ESLint.                                            |
| `npm run format`          | Prettier.                                          |
| `npm run prisma:generate` | Gera o Prisma Client.                              |
| `npm run prisma:migrate`  | Cria/aplica migração em dev.                       |
| `npm run prisma:deploy`   | Aplica migrações em produção.                      |
| `npm run prisma:studio`   | Abre o Prisma Studio.                              |
| `npm run db:seed`         | Executa o seed.                                    |

## Estrutura

```text
src/
├── config/        # env (Zod), constantes e versão
├── controllers/   # entrada HTTP
├── lib/           # utilitários puros (datas, senha, CSRF, validação...)
├── middleware/    # sessão, segurança, auth, rate limit, erros, locals
├── routes/        # públicas, auth e aplicação
├── services/      # regras de negócio
├── types/         # tipos de Express/Session
├── app.ts         # pipeline Express
└── server.ts      # bootstrap e shutdown
prisma/
├── schema.prisma
├── migrations/
└── seed.ts
views/             # EJS
public/            # CSS/JS/favicon
tests/             # Vitest
scripts/           # backup, restore, check-views, clean
```

## Fluxo de uma mudança

1. **Modelo**: se necessário, altere `prisma/schema.prisma` e crie migração.
2. **Regra**: implemente em `src/services` (lógica pura quando possível).
3. **Entrada**: adicione validação Zod em `src/lib/validation.ts`.
4. **Controller**: chame o serviço e renderize/redirecione.
5. **Rota**: registre em `src/routes` com a permissão correta.
6. **View**: atualize EJS e CSS se preciso.
7. **Testes**: cubra a regra nova.
8. **Validação**: typecheck, testes, check:views, build.

## Convenções

- TypeScript **strict**, sem `any` implícito.
- Aspas duplas, ponto e vírgula, largura 100 (Prettier).
- Nomes de domínio em português (`funcionarios`, `plantao`); código/infra em inglês.
- Serviços não conhecem `req`/`res` (exceto auditoria, que recebe `req` para IP/usuário).
- Controllers não acessam o Prisma diretamente (exceto consultas triviais de apoio).
- Erros operacionais usam `AppError`/`ValidationError`.
- Toda escrita sensível chama `recordAudit`.

## Datas

- Regra de ouro: datas de escala são **date-only em UTC** (`YYYY-MM-DD`).
- Use helpers de `src/lib/dates.ts` (`todayISO`, `startOfWeekISO`, `addWeeksISO`,
  `getMonthMatrix`, `getWeeksOfYear`, `parseISODate`, `toISODate`).
- Não use `new Date()` cru para comparar semanas.
- A passagem de plantão usa o fuso `APP_TIMEZONE`.

## Banco de dados

### Nova migração

```bash
# edite o schema
npx prisma migrate dev --name descricao_curta
```

Isso cria a pasta em `prisma/migrations` e aplica no banco local.

### Migração inicial (referência)

A migração inicial foi gerada com:

```bash
npx prisma migrate diff \
  --from-empty \
  --to-schema-datamodel prisma/schema.prisma \
  --script
```

### Boas práticas

- Nunca edite migração aplicada.
- Rode `prisma generate` após mudar o schema.
- Índices para colunas de busca/filtro.
- Use transações quando várias escritas dependem entre si.

## Tamanho e limpeza

`node_modules/` ocupa aproximadamente **400 MB** e é a maior parte do diretório local. Ele é
ignorado pelo Git e pode ser removido quando não estiver desenvolvendo:

```bash
rm -rf node_modules dist
npm ci
npm run build
```

Não há binários ou arquivos de instalação versionados. `.git` e `dist` são pequenos.

## Testes

- `tests/rotation.test.ts` cobre rodízio, validação de setores e matriz do calendário (domingo–sábado).
- `tests/schedules.test.ts` cobre CSV de feriados, normalização de intervalos, expediente de feriado
  e resolução de grupos do AD.
- Testes não acessam o banco; os trechos testados são puros.
- Para novas regras, prefira testar o serviço puro.
- `npm run check:views` valida a renderização EJS com dados fictícios.

Exemplo de teste:

```ts
import { describe, expect, it } from "vitest";
import { employeeForWeek } from "../src/services/rotation.service";

it("segue a ordem a partir da âncora", () => {
  // ...
});
```

## Views

- Layout autenticado: `views/layout.ejs`.
- Layout de login/erro: `views/layouts/auth.ejs`.
- Parciais: `views/partials`.
- Sempre escape dados do usuário: `<%= valor %>`.
- Use os helpers injetados (`formatDateBR`, `monthLabel`, `contrastColor`, etc.).
- Scripts inline precisam do nonce (`nonce="<%= cspNonce %>"`); prefira `public/js/app.js`.

## CSS

- `public/css/app.css` concentra o design system.
- Use variáveis CSS já existentes.
- Tema escuro via `[data-theme="dark"]`.
- Estilos de impressão em `@media print`.
- Respeite `prefers-reduced-motion`.

## Segurança no desenvolvimento

- Nunca desative CSRF/Helmet para “testar rápido”.
- `COOKIE_SECURE=false` só em HTTP local.
- Não commite `.env`.
- Não logue senhas ou tokens.
- Valide toda entrada nova com Zod.
- Aplique a permissão mínima na rota.

## Docker local

```bash
docker compose up -d --build
docker compose logs -f app
```

Para validar a configuração:

```bash
docker compose config
```

## Debug

- `LOG_LEVEL=debug` para mais detalhes.
- `docker compose exec db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"` para inspecionar.
- `npm run prisma:studio` para ver os dados.

## Checklist antes de abrir PR

- [ ] `npm run typecheck`
- [ ] `npm test`
- [ ] `npm run check:views`
- [ ] `npm run build`
- [ ] `npm run lint`
- [ ] Migração criada, se mudou o schema
- [ ] Permissões corretas nas rotas
- [ ] Auditoria nas escritas sensíveis
- [ ] Documentação atualizada
