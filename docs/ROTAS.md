# Rotas e permissões

Todas as rotas da aplicação usam o prefixo `/`. Rotas autenticadas passam por `requireAuth` e
`requirePasswordChanged`; rotas de escrita também validam CSRF.

## Legenda de permissões

| Sigla       | Perfil necessário                             |
| ----------- | --------------------------------------------- |
| Público     | Sem login.                                    |
| Autenticado | Qualquer usuário logado com senha já trocada. |
| Editor      | `ADMIN` ou `EDITOR`.                          |
| Admin       | Somente `ADMIN`.                              |

## Rotas públicas

| Método | Caminho                        | Permissão | Descrição                                                       |
| ------ | ------------------------------ | --------- | --------------------------------------------------------------- |
| GET    | `/healthz`                     | Público   | Verifica a conexão com o banco. Retorna `200` ou `503` em JSON. |
| GET    | `/branding/logo`               | Público   | Serve a logo cadastrada (PNG/JPEG/WEBP/GIF) com cache curto.    |
| GET    | `/publico/plantoes/:token`     | Público   | Página somente leitura da escala, se habilitada e token válido. |
| GET    | `/publico/plantoes/:token/ano` | Público   | Visão anual somente leitura da escala.                          |
| GET    | `/.well-known/security.txt`    | Público   | Contato de segurança no formato padrão.                         |
| GET    | `/robots.txt`                  | Público   | Bloqueia indexação (`Disallow: /`).                             |

## Autenticação

| Método | Caminho        | Permissão                     | Descrição                               |
| ------ | -------------- | ----------------------------- | --------------------------------------- |
| GET    | `/login`       | Público (redireciona logados) | Formulário de login.                    |
| POST   | `/login`       | Público                       | Autentica. Limitado por IP e por conta. |
| POST   | `/logout`      | Autenticado                   | Encerra a sessão.                       |
| GET    | `/conta/senha` | Autenticado                   | Formulário de troca de senha.           |
| POST   | `/conta/senha` | Autenticado                   | Troca a senha.                          |

> Quem ainda está com senha temporária (`mustChangePassword = true`) só acessa `/conta/senha` e
> `/logout`. Qualquer outra rota redireciona para a troca de senha.

## Aplicação

### Painel e calendários

| Método | Caminho           | Permissão   | Descrição                                           |
| ------ | ----------------- | ----------- | --------------------------------------------------- |
| GET    | `/`               | Público     | Redireciona para `/dashboard` (logado) ou `/login`. |
| GET    | `/dashboard`      | Autenticado | Visão geral da semana atual e próximas.             |
| GET    | `/calendario`     | Autenticado | Calendário mensal (`?year=2026&month=12`).          |
| GET    | `/calendario/ano` | Autenticado | Calendário anual (`?year=2026`).                    |

### Módulo Plantões

| Método | Caminho                          | Permissão   | Descrição                                           |
| ------ | -------------------------------- | ----------- | --------------------------------------------------- |
| GET    | `/plantoes`                      | Autenticado | Visão do módulo, atalhos e resumo da escala padrão. |
| GET    | `/plantoes/feriados`             | Autenticado | Lista feriados do ano (`?year=2026`).               |
| POST   | `/plantoes/feriados/importar`    | Admin       | Importa CSV de feriados.                            |
| POST   | `/plantoes/feriados`             | Admin       | Cria/atualiza um feriado manualmente.               |
| POST   | `/plantoes/feriados/:id/excluir` | Admin       | Remove um feriado.                                  |
| GET    | `/plantoes/escalas`              | Autenticado | Lista escalas de horário (`?editar=id`).            |
| POST   | `/plantoes/escalas`              | Admin       | Cria escala de horário.                             |
| POST   | `/plantoes/escalas/:id`          | Admin       | Atualiza escala de horário.                         |
| POST   | `/plantoes/escalas/:id/padrao`   | Admin       | Define a escala como padrão.                        |
| POST   | `/plantoes/escalas/:id/excluir`  | Admin       | Exclui escala não utilizada.                        |

### Escala

| Método | Caminho                             | Permissão   | Descrição                               |
| ------ | ----------------------------------- | ----------- | --------------------------------------- |
| GET    | `/plantao`                          | Autenticado | Lista as semanas do ano (`?year=2026`). |
| POST   | `/plantao/:weekStart/ajustar`       | Editor      | Define um ajuste manual para a semana.  |
| POST   | `/plantao/:weekStart/restaurar`     | Editor      | Remove o ajuste e volta ao rodízio.     |
| POST   | `/plantao/ano/:year/limpar-ajustes` | Editor      | Remove todos os ajustes manuais do ano. |
| POST   | `/plantao/ano/:year/recalcular`     | Admin       | Apaga e recria todas as semanas do ano. |

`weekStart` deve ser uma segunda-feira no formato `YYYY-MM-DD`.

### Técnicos

| Método | Caminho                      | Permissão   | Descrição                              |
| ------ | ---------------------------- | ----------- | -------------------------------------- |
| GET    | `/funcionarios`              | Autenticado | Lista técnicos e validação do rodízio. |
| GET    | `/funcionarios/novo`         | Editor      | Formulário de cadastro.                |
| POST   | `/funcionarios`              | Editor      | Cria técnico.                          |
| GET    | `/funcionarios/:id/editar`   | Editor      | Formulário de edição.                  |
| POST   | `/funcionarios/:id`          | Editor      | Atualiza técnico.                      |
| POST   | `/funcionarios/:id/arquivar` | Editor      | Desativa técnico (preserva histórico). |
| POST   | `/funcionarios/:id/reativar` | Editor      | Reativa técnico.                       |
| POST   | `/funcionarios/:id/mover`    | Editor      | Move o técnico na ordem do rodízio.    |

### Configurações

| Método | Caminho                                | Permissão | Descrição                                   |
| ------ | -------------------------------------- | --------- | ------------------------------------------- |
| GET    | `/configuracoes`                       | Admin     | Identidade, logo, paleta, âncora e AD.      |
| POST   | `/configuracoes`                       | Admin     | Atualiza identidade, cores, âncora e troca. |
| POST   | `/configuracoes/publico/regerar`       | Admin     | Gera um novo token do link público.         |
| POST   | `/configuracoes/ad`                    | Admin     | Salva configuração do Active Directory.     |
| POST   | `/configuracoes/ad/testar`             | Admin     | Testa bind e leitura do LDAP.               |
| POST   | `/configuracoes/ad/importar`           | Admin     | Importa/atualiza usuários do AD.            |
| POST   | `/configuracoes/ad/grupos`             | Admin     | Cria/atualiza regra grupo → perfil.         |
| POST   | `/configuracoes/ad/grupos/:id/excluir` | Admin     | Remove regra grupo → perfil.                |

### Usuários

| Método | Caminho                | Permissão | Descrição                   |
| ------ | ---------------------- | --------- | --------------------------- |
| GET    | `/usuarios`            | Admin     | Lista usuários.             |
| GET    | `/usuarios/novo`       | Admin     | Formulário de novo usuário. |
| POST   | `/usuarios`            | Admin     | Cria usuário.               |
| GET    | `/usuarios/:id/editar` | Admin     | Formulário de edição.       |
| POST   | `/usuarios/:id`        | Admin     | Atualiza usuário.           |
| POST   | `/usuarios/:id/senha`  | Admin     | Redefine senha temporária.  |
| POST   | `/usuarios/:id/status` | Admin     | Ativa/desativa usuário.     |

### Auditoria

| Método | Caminho      | Permissão | Descrição                      |
| ------ | ------------ | --------- | ------------------------------ |
| GET    | `/auditoria` | Admin     | Consulta paginada com filtros. |

## Códigos de erro

| Status | Código                           | Quando ocorre                             |
| ------ | -------------------------------- | ----------------------------------------- |
| 400    | `BAD_REQUEST`                    | Corpo/JSON malformado.                    |
| 401    | `INVALID_CREDENTIALS`            | E-mail/senha incorretos.                  |
| 403    | `FORBIDDEN`                      | Perfil sem permissão.                     |
| 403    | `CSRF_INVALID`                   | Token CSRF ausente ou expirado.           |
| 403    | `CSRF_ORIGIN`, `CSRF_FETCH_SITE` | Origem/cross-site bloqueado.              |
| 404    | `NOT_FOUND`                      | Recurso inexistente.                      |
| 409    | `SECTOR_CONFLICT`                | Ajuste viola a alternância de setores.    |
| 409    | `NO_SETTINGS`                    | Faltam técnicos/configuração.             |
| 409    | `DUPLICATE`, `IN_USE`            | Violação de unicidade ou registro em uso. |
| 413    | `PAYLOAD_TOO_LARGE`              | Corpo acima de 64 KB.                     |
| 422    | `VALIDATION_ERROR`               | Dados de formulário inválidos (Zod).      |
| 429    | `ACCOUNT_LOCKED`                 | Conta bloqueada por tentativas.           |
| 429    | —                                | Rate limit de IP excedido.                |
| 500    | `INTERNAL_ERROR`                 | Erro inesperado.                          |

## Formato das respostas

- Navegação normal: HTML (EJS).
- Rotas de API/health: JSON.
- Erros com `Accept: application/json` ou caminho não HTML: JSON no formato
  `{"error": {"code": "...", "message": "...", "fields": {...}}}`.
- Erros em HTML usam a página `errors/error.ejs` e, em produção, ocultam o stack trace.

## Notas

- Todos os `POST` exigem o campo oculto `_csrf`.
- O token CSRF é regenerado quando a sessão é recriada (login).
- Rotas autenticadas enviam `Cache-Control: no-store`.
- Redirecionamentos pós-login usam `returnTo` validado para evitar open redirect.
