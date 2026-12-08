# Checklist de produção

Use antes da primeira subida e em cada atualização relevante.

## Configuração

- [ ] `.env` criado a partir de `.env.example`.
- [ ] `.env` com permissão `600` e fora do versionamento.
- [ ] `NODE_ENV=production`.
- [ ] `POSTGRES_PASSWORD` longa e aleatória.
- [ ] `DATABASE_URL` com a mesma senha e host `db`.
- [ ] `SESSION_SECRET` com 32+ caracteres aleatórios (não o valor de exemplo).
- [ ] `ADMIN_PASSWORD` forte, sem palavras de exemplo como `TROQUE`.
- [ ] `COOKIE_SECURE=true`.
- [ ] `TRUST_PROXY=1` (Caddy).
- [ ] `APP_URL` e `APP_DOMAIN` corretos, sem `https://` no domínio do Caddy.
- [ ] `ACME_EMAIL` válido.
- [ ] `COMPANY_NAME` definido.
- [ ] `RUN_SEED=true` na primeira subida.
- [ ] `LOG_LEVEL=info`.

## Infraestrutura

- [ ] Docker Engine 24+ e Compose v2 instalados.
- [ ] DNS `A`/`AAAA` apontando para o servidor.
- [ ] Portas 80 e 443 liberadas.
- [ ] Portas 3000 e 5432 **não** publicadas.
- [ ] Firewall restrito (SSH por chave).
- [ ] Host atualizado.
- [ ] Espaço em disco suficiente.
- [ ] `docker compose config` sem erros.

## Segurança

- [ ] HTTPS funcionando (certificado válido).
- [ ] HSTS presente.
- [ ] CSP ativa (sem erros no console).
- [ ] Cookies `httpOnly`/`secure`.
- [ ] Login com senha temporária obriga troca.
- [ ] Perfis revisados.
- [ ] Usuário administrador inicial com senha trocada.
- [ ] `security.txt` acessível.
- [ ] `robots.txt` bloqueando indexação.
- [ ] Container da app não-root e read-only.

## Dados e escala

- [ ] Configurações revisadas (empresa, âncora, técnico âncora, horário).
- [ ] Regra de alternância de setores ativada.
- [ ] Técnico provisório “Técnico 2” renomeado.
- [ ] Ordem do rodízio conferida.
- [ ] Cores conferidas (contraste).
- [ ] Calendário mensal confere com a planilha antiga.
- [ ] Calendário anual confere.
- [ ] Semana atual e próxima corretas.

## Operação

- [ ] Backup inicial gerado.
- [ ] Restauração testada.
- [ ] Backups copiados para local externo.
- [ ] Monitoramento de `/healthz` configurado.
- [ ] Alertas de disco/CPU/memória.
- [ ] Retenção de auditoria e backups definida.
- [ ] Procedimento de reset de senha documentado.
- [ ] Responsável pela operação definido.

## Pós-subida

- [ ] `docker compose ps` saudável.
- [ ] Logs sem erros.
- [ ] Login funciona.
- [ ] Troca de senha funciona.
- [ ] Calendários carregam.
- [ ] Impressão colorida funciona.
- [ ] Ajuste manual e restauração funcionam.
- [ ] Logo e paleta renderizam no login e no menu.
- [ ] Domingo aparece como primeira coluna do calendário.
- [ ] Painel flutuante do dia abre, acompanha o scroll e fecha no “X”.
- [ ] Escala de horário padrão confere com o modelo real.
- [ ] Feriados do ano importados e destacados.
- [ ] Active Directory testado/importado (se usado) e regras de grupo revisadas.
- [ ] Auditoria registrando eventos.
- [ ] Usuários de teste removidos ou desativados.

## Atualizações

- [ ] Backup antes de atualizar.
- [ ] `git pull` sem conflitos.
- [ ] `docker compose up -d --build`.
- [ ] Migrações aplicadas.
- [ ] `/healthz` OK.
- [ ] Teste rápido de login e calendário.
