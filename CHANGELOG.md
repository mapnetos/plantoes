# Changelog

Todas as mudanças relevantes do projeto são registradas aqui.
O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto usa
[Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [1.0.1] - 2026-12-08

### Corrigido

- Login recusado com `403 CSRF_ORIGIN` no Chrome/Edge. A política `Referrer-Policy: no-referrer`
  fazia o navegador enviar `Origin: null` em POSTs de formulário same-origin. A política passou a
  ser `same-origin`; o `origin` agora é preservado e o token CSRF continua obrigatório.
- Verificação de renderização das views agora falha se o meta `referrer` voltar para `no-referrer`.

## [1.0.0] - 2026-12-08

### Adicionado

- Aplicação MVC em Node.js + TypeScript + Express + EJS.
- Autenticação com sessão em PostgreSQL, scrypt, bloqueio de conta e troca obrigatória de senha.
- Perfis de acesso: Administrador, Editor e Visualizador.
- Cadastro de técnicos com cor, setor, contato, ordem de rodízio e status.
- Rodízio semanal automático, com âncora configurável e regra de alternância de setores.
- Materialização das semanas em `Assignment`, preservando histórico e ajustes manuais.
- Calendário mensal colorido por técnico.
- Calendário anual com 12 miniaturas coloridas.
- Escala do ano com ajuste manual, restauração, limpeza de ajustes e recálculo.
- Painel com semana atual, próxima passagem e próximas semanas.
- Configurações de empresa, âncora, horário de passagem e regra de setores.
- Gestão de usuários com proteção do último administrador.
- Auditoria paginada de ações sensíveis.
- Tema claro/escuro, layout responsivo, acessibilidade e estilos de impressão.
- Segurança: Helmet + CSP por nonce, HSTS, CSRF, rate limit, validação Zod, redirecionamento seguro.
- Docker com PostgreSQL, aplicação e Caddy (HTTPS automático), container não-root/read-only.
- Scripts de backup e restauração (bash e PowerShell).
- Migração inicial do Prisma e seed idempotente.
- Documentação completa em `README.md`, `docs/` e `SECURITY.md`.
- Testes do rodízio, validação de setores e matrizes de calendário.
- Verificação de renderização de todas as views (`npm run check:views`).

### Notas

- O nome provisório **“Técnico 2”** deve ser substituído pelo nome real.
- O nome da empresa é configurável no `.env` e em **Configurações**.
- A planilha Google original não foi lida por restrição de acesso; o modelo foi implementado com
  base nas regras informadas.
