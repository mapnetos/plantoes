# Segurança

Este documento explica os controles implementados e como operá-los com segurança.

## Princípios

1. **Menor privilégio**: cada perfil só acessa o necessário.
2. **Defesa em profundidade**: vários controles independentes (rede, aplicação, sessão, dados).
3. **Falha segura**: erros não expõem detalhes internos em produção.
4. **Rastreabilidade**: ações sensíveis vão para a auditoria.
5. **Segredos fora do código**: tudo vem do ambiente.

## Cabeçalhos HTTP

Aplicados via Helmet:

| Cabeçalho                      | Valor                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------ |
| `Content-Security-Policy`      | `default-src 'self'`, script por **nonce**, `frame-ancestors 'none'`, `object-src 'none'`. |
| `Strict-Transport-Security`    | `max-age=15552000; includeSubDomains` (somente produção).                                  |
| `X-Content-Type-Options`       | `nosniff`.                                                                                 |
| `Referrer-Policy`              | `same-origin` (não vaza caminhos para outros sites e preserva o `Origin` em formulários).  |
| `Cross-Origin-Opener-Policy`   | `same-origin`.                                                                             |
| `Cross-Origin-Resource-Policy` | `same-origin`.                                                                             |
| `Permissions-Policy`           | Desabilita câmera, microfone, geolocalização, pagamento, USB etc.                          |
| `X-Powered-By`                 | Removido (`app.disable`).                                                                  |

A CSP permite estilos inline porque as cores dos técnicos são dinâmicas, aceita `data:` e imagens
HTTPS para a logo e permite apenas scripts com o nonce gerado por requisição.

## CSRF

Proteção em duas camadas (`src/middleware/security.ts`):

1. **Origem**: se `Origin` existir, precisa bater com o `Host`. `Origin: null` é recusado.
2. **Fetch Metadata**: `Sec-Fetch-Site` deve ser `same-origin`, `same-site` ou `none`.
3. **Token sincronizador**: todo método de escrita exige `_csrf` igual ao token da sessão,
   comparado em tempo constante.

O token é regenerado no login (sessão recriada).

> **Por que `Referrer-Policy: same-origin` e não `no-referrer`?** O Chrome envia
> `Origin: null` em POSTs de formulário quando a página usa `no-referrer`, mesmo sendo
> same-origin. Isso fazia o login ser recusado com `CSRF_ORIGIN`. `same-origin` mantém o
> `Origin` correto e continua sem enviar referenciador para outros domínios. Ausência de
> `Origin` (alguns navegadores) é aceita e o token CSRF continua obrigatório.

## Sessões

- Armazenadas no PostgreSQL (`user_sessions`), não em memória.
- Cookie `plantoes.sid` com `httpOnly`, `sameSite=lax`, `path=/`.
- `secure=true` em produção (`COOKIE_SECURE`).
- Expiração de **8 horas** com renovação (`rolling`).
- `resave: false`, `saveUninitialized: false`.
- Login faz `session.regenerate` para evitar fixação de sessão.
- Sessão é destruída ao desativar/inativar o usuário na próxima requisição.

## Senhas

- Hash **scrypt** com `N=32768`, `r=8`, `p=1`, chave de 64 bytes e salt aleatório de 16 bytes.
- Formato: `scrypt$N$r$p$saltBase64$hashBase64`.
- Comparação com `timingSafeEqual` (tempo constante).
- Requisitos: mínimo **12 caracteres**, com pelo menos uma letra e um número; diferente da atual.
- `mustChangePassword` obriga a troca no primeiro acesso e após reset administrativo.

## Página pública

- Desativada por padrão.
- Habilitada apenas por administrador e protegida por token aleatório de 24 bytes (base64url).
- Somente leitura, sem sessão e sem dados sensíveis (sem e-mail, telefone, usuários ou auditoria).
- `noindex, nofollow, noarchive` e `robots.txt` bloqueiam indexação.
- Token pode ser revogado com **Gerar novo link**; desabilitar a opção também bloqueia o acesso.
- O token na URL deve ser tratado como uma credencial de acesso.

## Active Directory (LDAP)

- Integração **opcional** e desativada por padrão.
- A senha de bind é armazenada criptografada com **AES-256-GCM**, usando uma chave derivada de
  `SESSION_SECRET` (`scrypt`) e IV aleatório por gravação.
- Trocar `SESSION_SECRET` invalida a senha de bind; nesse caso, informe-a novamente na interface.
- A autenticação do usuário é feita em **bind próprio**, após localizar o DN com a conta de serviço.
  A senha do usuário nunca é armazenada.
- Usuários importados têm `authSource = AD` e `passwordHash = null`; a redefinição de senha local
  é bloqueada para eles.
- Grupos do AD são mapeados para perfis por regras configuráveis; o nome do grupo é comparado sem
  acentos e sem diferenciar maiúsculas/minúsculas.
- A importação ignora contas desativadas (`userAccountControl & 2`) e não sobrescreve contas locais
  com o mesmo e-mail. O último administrador ativo não é rebaixado automaticamente.
- Em `ldaps://`, o cliente aceita certificados internos (`rejectUnauthorized: false`). Em redes
  críticas, prefira uma CA interna confiável e ajuste o cliente.
- Upload de logo aceita PNG/JPEG/WEBP/GIF (máx. 300 KB). SVG é recusado no upload para evitar
  execução de script em conteúdo same-origin; a logo padrão continua sendo um SVG embutido.

## Bloqueio de conta

- **5 tentativas** incorretas bloqueiam a conta por **15 minutos**.
- Durante o bloqueio, o login retorna `429` com o tempo restante.
- Login bem-sucedido zera o contador.
- Rate limit adicional por IP no `POST /login` (20 tentativas / 15 min, contando só falhas).
- Rate limit global: 600 requisições / 15 min por IP.

## Autorização (RBAC)

| Recurso                                | Visualizador | Editor | Admin |
| -------------------------------------- | ------------ | ------ | ----- |
| Ver painel/calendários/escala/técnicos | Sim          | Sim    | Sim   |
| Ajustar escala                         | Não          | Sim    | Sim   |
| Gerenciar técnicos                     | Não          | Sim    | Sim   |
| Ver feriados e escalas de horário      | Sim          | Sim    | Sim   |
| Gerenciar feriados/escalas de horário  | Não          | Não    | Sim   |
| Configurações / Active Directory       | Não          | Não    | Sim   |
| Usuários                               | Não          | Não    | Sim   |
| Auditoria                              | Não          | Não    | Sim   |

Proteções adicionais:

- não é possível remover o próprio perfil de administrador;
- não é possível desativar a própria conta;
- o último administrador ativo não pode ser removido/desativado;
- e-mails são únicos entre usuários e técnicos.

## Validação de entrada

- Todos os formulários passam por **Zod**.
- Limite de corpo: **1 MB** para formulários (por causa da logo) e **64 KB** para JSON; 100 parâmetros.
- Cores validadas como `#RRGGBB`.
- Datas validadas como `YYYY-MM-DD` e segunda-feira quando aplicável.
- IDs e e-mails normalizados.
- Saída EJS escapada por padrão (`<%= %>`); conteúdo dinâmico em HTML usa escape explícito.

## Open redirect

O `returnTo` salvo no login só é usado se for um caminho local válido (começa com `/`, sem `//`).
Qualquer outro valor cai em `/dashboard`.

## Auditoria

Eventos registrados (tabela `AuditLog`):

- `LOGIN_SUCCESS`, `LOGIN_FAILED`, `LOGOUT`;
- `PASSWORD_CHANGED`, `PASSWORD_CHANGE_FAILED`, `PASSWORD_RESET`;
- criação/edição/movimentação/desativação/reativação de técnicos;
- ajustes manuais, restaurações, limpeza de ajustes e recálculo de ano;
- alterações de configuração;
- criação/edição/desativação de usuários.

Campos: usuário, e-mail, ação, entidade, ID, detalhes (JSON), IP, user agent e data. **Nunca**
armazena senhas. Falhas de gravação não derrubam a operação principal.

## Logs

- `pino` estruturado.
- Redige `authorization`, `cookie`, `password`, `currentPassword`, `newPassword`, `confirmPassword`,
  `passwordHash` e `SESSION_SECRET`.
- `/healthz` não é logado para evitar ruído.
- Em produção, sem stack trace nas respostas.

## Infraestrutura

- **PostgreSQL** sem porta publicada no host; acessível apenas pela rede interna do Compose.
- **Aplicação** sem porta publicada; só o Caddy expõe 80/443.
- Container da aplicação:
  - usuário **não-root** (`plantoes`, UID 1001);
  - sistema de arquivos **somente leitura** (`read_only: true`) com `/tmp` em `tmpfs`;
  - `cap_drop: ALL`;
  - `no-new-privileges:true`;
  - `dumb-init` como init (reap de processos).
- **Caddy**: HTTPS automático, HSTS, compressão e remoção do header `Server`.
- `.dockerignore` impede que `.env`, chaves, testes e documentação entrem na imagem.
- `.env` com permissão `600`, fora do versionamento.

## Segredos

- `SESSION_SECRET`: 32+ caracteres aleatórios; em produção o app recusa o valor padrão.
- `ADMIN_PASSWORD`: forte; em produção o app recusa a senha padrão.
- `POSTGRES_PASSWORD`: longa e aleatória.
- Nunca versione `.env`.
- Troque segredos se houver suspeita de vazamento e reinicie os containers.

## Recomendações operacionais

- Use HTTPS sempre (`COOKIE_SECURE=true`).
- Mantenha o host e as imagens atualizados.
- Restrinja SSH por chave e firewall.
- Faça backups regulares e teste a restauração.
- Monitore `LOGIN_FAILED` e `ACCOUNT_LOCKED` na auditoria.
- Revise usuários inativos periodicamente.
- Defina retenção para `AuditLog` e backups.
- Considere WAF/rate limit no proxy se o sistema for exposto à internet aberta.

## Limitações conhecidas

- A proteção CSRF depende de cookies de sessão; não há API pública por token.
- Não há 2FA/MFA integrado.
- A auditoria não é assinada criptograficamente; proteja o acesso ao banco.
- O rate limit em memória é por instância; com múltiplas réplicas, use um store compartilhado.
- Não há varredura automatizada de dependências no pipeline; rode `npm audit` regularmente.
