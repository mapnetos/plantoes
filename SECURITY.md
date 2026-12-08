# Política de segurança

## Versões suportadas

Este é um projeto privado de uso interno. Apenas a versão em produção atual recebe correções de
segurança.

| Versão | Suporte |
| ------ | ------- |
| 1.0.x  | Sim     |

## Reportar uma vulnerabilidade

**Não** abra issue pública para vulnerabilidades. Envie um relato privado para o responsável de TI
da empresa ou para o contato indicado em `/.well-known/security.txt`.

Inclua, se possível:

- descrição do problema e impacto;
- passos para reproduzir;
- versão/commit afetado;
- ambiente (navegador, sistema, URL);
- sugestão de correção, se houver;
- forma de contato para retorno.

### O que esperar

- Confirmação de recebimento em até **3 dias úteis**.
- Avaliação inicial em até **7 dias úteis**.
- Correção priorizada conforme severidade.
- Crédito pelo relato, se desejado.

### Escopo

Dentro do escopo:

- a aplicação web e suas rotas;
- autenticação, sessões e autorização;
- CSRF, XSS, injeção, open redirect;
- configuração do Docker/Compose/Caddy;
- exposição indevida de dados.

Fora do escopo:

- engenharia social;
- ataques de força bruta em massa sem impacto comprovado;
- relatos automatizados sem reprodução;
- versões desatualizadas sem impacto no sistema atual;
- infraestrutura de terceiros (provedor, DNS, etc.).

## Práticas do projeto

- Senhas com **scrypt** e comparação em tempo constante.
- Sessão em PostgreSQL, cookie `httpOnly`/`secure`/`sameSite`.
- CSRF com token sincronizador + validação de origem.
- CSP por nonce, HSTS e cabeçalhos restritivos.
- RBAC e validação de entrada com Zod.
- Bloqueio de conta e rate limit.
- Auditoria de ações sensíveis.
- Container não-root, read-only, sem capabilities.

Detalhes em [docs/SEGURANCA.md](docs/SEGURANCA.md).

## Recomendações aos operadores

- Mantenha o `.env` protegido (permissão `600`, fora do versionamento).
- Use HTTPS obrigatório.
- Faça backups regulares e teste a restauração.
- Atualize dependências e imagens.
- Revise usuários e acessos periodicamente.
- Monitore tentativas de login e bloqueios.
- Nunca rode `docker compose down -v` em produção.

## Divulgação responsável

Pedimos que a vulnerabilidade não seja divulgada publicamente antes da correção e de um prazo
razoável para atualização dos ambientes. Comprometemo-nos a manter contato durante o processo.
