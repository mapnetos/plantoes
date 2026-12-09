# Changelog

Todas as mudanças relevantes do projeto são registradas aqui.
O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto usa
[Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [1.2.4] - 2026-12-09

### Alterado

- Navegação pública limitada ao **ano atual**; o próximo ano só é liberado a partir de julho
  (6 meses antes de janeiro). Anos anteriores e anos além do permitido são bloqueados.
- Setas de navegação pública ficam desabilitadas quando o limite é atingido.
- Acesso manual por URL (`?year=...`) também é normalizado para o intervalo permitido.

## [1.2.3] - 2026-12-09

### Adicionado

- Cartão **Plantão atual** também na visão anual da página pública, com técnico, setor, período,
  próxima troca e escala de horário.
- Componente compartilhado `partials/public-current.ejs` entre as visões mensal e anual.

## [1.2.2] - 2026-12-09

### Adicionado

- **Visão anual na página pública**: link `/publico/plantoes/<token>/ano`, com os 12 meses em
  miniaturas, legenda, feriados e navegação de ano.
- Botão **Ver ano** no calendário público mensal e **Ver mês** no anual.
- Clique nos dias do ano público abre o mesmo painel flutuante de detalhes.

## [1.2.1] - 2026-12-09

### Corrigido

- Link público era montado a partir de `APP_URL`, que no Coolify inclui a porta interna `:3000`.
  Agora o link usa o host/protocolo públicos da requisição (respeitando `X-Forwarded-Host`).
- Documentação do link público atualizada.

## [1.2.0] - 2026-12-09

### Adicionado

- **Página pública de plantões** em `/publico/plantoes/<token>`, sem login.
- Link **tokenizado** (não adivinhável), com opção de habilitar/desabilitar e **gerar novo link**
  em Configurações.
- Visualização pública somente leitura: mês com domingo primeiro, técnico/setor/cor, semanas,
  feriados, expediente, plantão atual e próximas semanas.
- Nenhum dado sensível é exposto: sem e-mails, telefones, usuários, auditoria ou configurações.
- Página com `noindex, nofollow`, `robots.txt` bloqueado e sem links administrativos.
- Nova migração `20261209120000_public_calendar`.

### Alterado

- Configurações ganharam o cartão **Página pública de plantões** com link copiável.
- Ajustes de layout responsivo para a visualização pública.

## [1.1.4] - 2026-12-09

### Adicionado

- **Revalidação de sessão AD** a cada `AD_SESSION_REVALIDATE_MINUTES` (padrão 5 min): atualiza
  perfil por grupos, nome/DN, e encerra a sessão se a conta for desativada ou removida no AD.
- Importação do AD agora **desativa contas locais** de usuários desativados no diretório.
- Contagem de contas desativadas no resultado da importação e na auditoria.
- Proteção do último administrador também na revalidação/importação.
- Revalidação usa fail-open quando o AD está indisponível: mantém a sessão e registra o erro no log.

### Documentado

- Ciclo de vida de senha, grupos, desativação e indisponibilidade do AD.
- Nova variável `AD_SESSION_REVALIDATE_MINUTES`.

## [1.1.3] - 2026-12-09

### Corrigido

- **LDAP signing / integridade do Active Directory**: conexões `ldap://` agora fazem **StartTLS**
  antes do bind. O AD recusava o `simple bind` com
  `00002028: The server requires binds to turn on integrity checking if SSL\TLS are not already active`.
- `ldaps://` continua usando TLS direto no construtor do cliente.
- A mesma elevação TLS é aplicada ao bind de serviço, ao bind de verificação do usuário e ao
  fallback por template de DN.
- IP de exemplo atualizado para `192.168.254.200` no seed/documentação.

## [1.1.2] - 2026-12-09

### Corrigido

- **Testar conexão/importar do Active Directory** agora usam os valores preenchidos no
  formulário no mesmo envio, sem exigir que a configuração seja salva antes. A senha em branco
  continua reaproveitando a senha salva/ambiente.
- Mensagens de erro de rede do AD agora são exibidas de forma explícita, incluindo
  `EHOSTUNREACH`/timeout.

### Documentado

- Requisitos de conectividade entre o servidor da aplicação e o controlador de domínio.
- Diagnóstico de `EHOSTUNREACH`, `ETIMEDOUT` e `AD_NOT_CONFIGURED`.
- Diagnóstico de L2/ARP (`ip neigh`, `ip route get`, `ping`) para separar falta de rota de erro de
  credenciais.
- Orientação sobre Base DN, bind, teste e importação.
- Tamanho local do projeto (`node_modules` ~400 MB, ignorado pelo Git e recriável com `npm ci`).

## [1.1.1] - 2026-12-09

### Corrigido

- **Cache de CSS/JS**: os arquivos estáticos eram servidos por 7 dias sem troca de URL, então o HTML
  1.1.0 carregava o CSS/JS antigos (ícones gigantes, menu quebrado). Layouts agora usam
  `/css/app.css?v=versão` e `/js/app.js?v=versão`.
- Botão de três traços (menu mobile) aparecia no desktop por conflito de especificidade com
  `.icon-btn`; agora só é exibido em telas de até 900 px.
- Linha “Feriado —” aparecia no painel flutuante mesmo sem feriado; o atributo `hidden` passou a
  vencer o `display:flex`.
- Períodos exibidos terminavam no domingo, embora a troca ocorra na segunda às 10h. Rótulos de
  período agora terminam no próximo dia/horário de troca.
- Rótulos de cor do menu lateral agora se adaptam a paletas claras/escuras.

## [1.1.0] - 2026-12-09

### Adicionado

- **Identidade visual configurável**: upload de logo (armazenada no banco), URL alternativa,
  presets de paleta e cores principal, de apoio e do menu lateral.
- **Menu de módulos**: seção **Plantões** com submenus para visão do módulo, calendários,
  escala do ano, feriados e escalas de horário. Estrutura preparada para novos módulos.
- **Escalas de horário configuráveis** (`WorkSchedule`): intervalos por dia da semana, intervalos
  de almoço, cobertura de feriados, presets (modelo real, 24×7, comercial e estendido), criação,
  edição, exclusão e definição da escala padrão.
- **Modelo real pré-cadastrado**: segunda a sexta 10–12 e 14–20; sábado 8–12 e 15–17;
  domingo/feriados 8–12; passagem de plantão às segundas às 10h.
- **Cadastro de feriados** (`Holiday`) com importação de CSV no formato
  `data,dia_semana,feriado,tipo`, aceitando `dd/mm/aaaa` ou `aaaa-mm-dd`, edição manual,
  filtro por ano e exclusão.
- **Calendário integrado aos feriados e horários**: destaque de feriados, expediente do dia,
  nomes dos técnicos em chips flutuantes e painel de detalhes fixo (acompanha o scroll) com
  fechamento por “X”, Esc ou clique fora, responsivo em formato de bottom sheet no mobile.
- **Domingo como primeira coluna** nos calendários mensal e anual.
- **Active Directory / LDAP** (`ldapts`): configuração de URL, base DN, bind, filtro, domínio,
  perfil padrão, teste de conexão, importação de usuários e regras grupo → perfil, com
  criptografia AES-256-GCM da senha de bind usando a chave de sessão.
- Regras iniciais: `LADMI_LANSOFT` → Administrador e `n1_sustentacao` → Visualizador.
- Login por e-mail ou usuário do AD; usuários importados autenticam com a senha da rede.
- Variáveis opcionais `AD_*` para bootstrap da integração.
- Migração `20261209000000_branding_escalas_feriados_ad`.

### Alterado

- Sidebar agora recolhe para o modo somente ícones pelo “X” em telas grandes, com estado
  persistido; o botão de três traços fica restrito a telas menores (até 900 px).
- Horário padrão de passagem passou a ser **segunda-feira às 10:00** (ajustável).
- Calendário mensal passa a exibir o expediente de cada dia e a marcar a virada semanal na segunda.
- Rodapé e painel exibem o dia/horário de troca configurado, em vez de texto fixo de domingo.
- Tela de usuários identifica contas do Active Directory e oculta a redefinição de senha local.
- Documentação atualizada e nova página dedicada ao Active Directory.

### Corrigido

- Nomes dos colaboradores não ficavam visíveis de forma responsiva no calendário.
- Ordem dos dias no calendário começava na segunda-feira.
- Menu lateral não tinha recolhimento por ícones e exibia o botão mobile em telas grandes.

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
