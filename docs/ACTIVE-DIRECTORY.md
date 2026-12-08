# Active Directory (LDAP)

A integração com o Active Directory é **opcional** e usa a biblioteca
[`ldapts`](https://github.com/ldapts/ldapts), cliente LDAP mantido e amplamente utilizado no
ecossistema Node.js.

Com ela, o sistema pode:

- testar a conexão com o controlador de domínio;
- importar usuários do domínio (nome, e-mail, `sAMAccountName` e grupos);
- autenticar usuários com a senha da rede;
- mapear grupos do AD para perfis (`ADMIN`, `EDITOR`, `VIEWER`).

## Pré-requisitos de rede

- A aplicação precisa alcançar o controlador de domínio na porta **389** (`ldap://`) ou **636**
  (`ldaps://`).
- A conta de bind precisa permissão de leitura na Base DN.
- Em redes com firewall, libere a rota entre o container e o AD.

## Configuração pela interface

Abra **Configurações → Active Directory**.

> A migração/seed pré-preenche a URL `ldap://192.168.254.200:389`, o usuário
> `lansoft\administrator`, o domínio `lansoft.local` e a Base DN `DC=lansoft,DC=local` como
> referência do ambiente informado. Ajuste conforme a sua floresta; a integração só é ativada após
> marcar a opção e salvar.

Para conferir a Base DN em qualquer ambiente, consulte o RootDSE:

```text
defaultNamingContext: DC=lansoft,DC=local
rootDomainNamingContext: DC=lansoft,DC=local
dnsHostName: SRV-AD1.lansoft.local
```

### TLS/StartTLS e LDAP signing

O Active Directory normalmente recusa `simple bind` em `ldap://` sem integridade:

```text
00002028: LdapErr: DSID-0C09035C, comment: The server requires binds to turn on
integrity checking if SSL\TLS are not already active on the connection
```

O sistema resolve isso automaticamente:

- `ldap://...:389` → faz **StartTLS** antes do bind (recomendado);
- `ldaps://...:636` → usa TLS desde o início.

Para certificados internos/autoassinados, a validação é flexibilizada
(`rejectUnauthorized: false`). Se sua política exigir CA interna, ajuste o cliente em
`src/services/ad.service.ts` para apontar a CA confiável.

| Campo                           | Exemplo                                        | Observação                                  |
| ------------------------------- | ---------------------------------------------- | ------------------------------------------- |
| URL do LDAP                     | `ldap://192.168.254.200:389`                   | Use `ldaps://` para TLS.                    |
| Base DN                         | `DC=lansoft,DC=local`                          | Raiz da busca de usuários.                  |
| Domínio de login                | `lansoft.local`                                | Usado para montar e-mails sem `mail`.       |
| Usuário de bind                 | `lansoft\administrator`                        | Conta de serviço com leitura.               |
| Senha de bind                   | `••••••`                                       | Armazenada criptografada.                   |
| Template de DN do usuário       | `lansoft\{username}`                           | Alternativa quando não há conta de serviço. |
| Filtro LDAP                     | `(&(objectCategory=person)(objectClass=user))` | Pode restringir por OU/atributo.            |
| Perfil padrão sem grupo mapeado | `VIEWER`                                       | Aplicado a quem não casa com nenhuma regra. |

> A configuração salva na interface tem prioridade sobre as variáveis `AD_*` do ambiente. As
> variáveis servem apenas como bootstrap inicial quando o banco ainda não tem configuração.

### Variáveis de ambiente (bootstrap)

```env
AD_URL=ldap://192.168.254.200:389
AD_BASE_DN=DC=lansoft,DC=local
AD_BIND_DN=lansoft\administrator
AD_BIND_PASSWORD=senha-da-conta-de-servico
AD_LOGIN_DOMAIN=lansoft.local
AD_USER_DN_TEMPLATE=
AD_USER_FILTER=
```

Na primeira execução do seed, se esses valores existirem e o banco ainda não tiver `adUrl`, a
configuração é criada e a senha é criptografada. Depois disso, a interface manda.

## Regras grupo → perfil

Cadastre em **Configurações → Active Directory → Grupos do AD → perfis**:

| Grupo            | Perfil        | Prioridade |
| ---------------- | ------------- | ---------- |
| `LADMI_LANSOFT`  | Administrador | 100        |
| `n1_sustentacao` | Visualizador  | 50         |

O seed já cria essas duas regras.

- A comparação ignora acentos e maiúsculas/minúsculas (`n1_sustentação` casa com `n1_sustentacao`).
- A regra de **maior prioridade** vence. Em empate, o perfil mais permissivo vence.
- Regras inativas são ignoradas.
- **Grupos aninhados não são expandidos**: a regra deve usar um grupo que apareça diretamente em
  `memberOf` do usuário (ou o grupo deve ser atribuído diretamente).
- É possível adicionar, atualizar e excluir regras pela interface.

## Testar conexão e importar

1. Preencha URL, Base DN, usuário/senha de bind e domínio.
2. Clique em **Testar conexão**.
3. Clique em **Importar usuários**.

Os botões enviam os campos do formulário no mesmo POST. **Não é obrigatório salvar antes**; a
configuração só é persistida quando você clica em **Salvar Active Directory**. Se o campo de senha
estiver em branco, o sistema reutiliza a senha já salva (ou a variável `AD_BIND_PASSWORD`).

O resultado aparece no topo da página e permanece visível mesmo com o salto para a seção de AD.

A importação:

- busca os usuários na Base DN com o filtro configurado;
- ignora contas desativadas (`userAccountControl & 2`);
- usa `mail` como e-mail; se ausente, monta `sAMAccountName@domínio`;
- cria ou atualiza usuários com `authSource = AD`, `passwordHash = null`;
- aplica o perfil conforme as regras de grupo;
- **não sobrescreve** uma conta local com o mesmo e-mail/usuário (registra aviso);
- **não rebaixa** o último administrador ativo do sistema;
- preserva contas/ajustes existentes.

Contas importadas usam a senha da rede no login. A tela de usuários exibe o selo **AD** e não
oferece redefinição de senha local.

## Login

O formulário aceita:

- e-mail local cadastrado;
- e-mail corporativo do AD;
- usuário do AD, com ou sem domínio (`nome`, `lansoft\nome`).

Fluxo:

1. O sistema localiza a conta pelo e-mail ou `adUsername`.
2. Se `authSource = AD`, faz bind de serviço, localiza o DN, confere a senha em um bind próprio e lê
   os grupos.
3. Aplica as regras e atualiza o perfil se necessário.
4. Cria a sessão e registra auditoria.

Falhas de senha seguem o mesmo bloqueio de conta local (5 tentativas / 15 minutos).

## Ciclo de vida: senha, grupos e desativação

| Mudança no AD                | O que acontece no sistema                                                                  |
| ---------------------------- | ------------------------------------------------------------------------------------------ |
| **Senha alterada**           | O próximo login usa a nova senha automaticamente. A senha nunca é armazenada localmente.   |
| **Grupos alterados**         | O perfil é recalculado no próximo login **ou** na importação. Com a revalidação de sessão, |
|                              | a mudança também é aplicada em até `AD_SESSION_REVALIDATE_MINUTES` (padrão 5 min).         |
| **Conta desativada**         | Novo login é bloqueado imediatamente. Sessões ativas são encerradas na próxima revalidação |
|                              | (padrão em até 5 min) e a importação marca a conta local como inativa.                     |
| **Conta removida/renomeada** | A revalidação não encontra o usuário e desativa a conta local; o login fica bloqueado.     |
| **AD indisponível**          | A sessão é mantida (fail-open) e o erro vai para o log; nova autenticação falha de forma   |
|                              | explícita. Isso evita derrubar todos os usuários por indisponibilidade da rede.            |

Detalhes:

- A revalidação usa a conta de bind (sem precisar da senha do usuário) e atualiza
  `User.role`, `adDn`, nome e `lastAdSyncAt`.
- O intervalo é configurável por `AD_SESSION_REVALIDATE_MINUTES`; `0` revalida em toda requisição.
- O último administrador ativo não é desativado/rebaixado automaticamente, para evitar perda total
  de acesso. O evento é registrado no log.
- A importação desativa contas locais de usuários que estão desativados no AD.
- Se uma conta for **reativada no AD**, clique em **Importar usuários** (ou reative a conta em
  **Usuários**) para liberar o acesso novamente.
- **Troca de senha não encerra sessões já abertas.** O AD não notifica o sistema sobre a troca; se
  for necessário revogar sessões após troca de senha, isso deve ser feito por uma política de
  sessão mais curta ou desativação/reativação da conta.
- Desativações por revalidação e mudanças de perfil geram registros de auditoria
  (`AD_SESSION_DEACTIVATED`, `AD_SESSION_ROLE_UPDATED`).

## Segurança

- A senha de bind é criptografada com **AES-256-GCM** e chave derivada de `SESSION_SECRET`.
- Trocar `SESSION_SECRET` invalida a senha salva; informe novamente na interface.
- Nunca versione a senha no Git. Se ela foi compartilhada por chat/e-mail, considere rotacioná-la
  depois da configuração.
- A senha do usuário nunca é armazenada.
- Conexões `ldap://` são elevadas com **StartTLS** antes do bind; `ldaps://` já usa TLS.
- Em conexões TLS, o cliente aceita certificados internos. Para produção rígida, prefira uma CA
  interna confiável.
- O sistema não faz _auto-provisionamento_: é preciso importar usuários antes do login.

## Conectividade de rede

O erro mais comum é o servidor da aplicação não ter rota até o controlador de domínio:

```text
Falha ao conectar no Active Directory: connect EHOSTUNREACH 192.168.254.200:389
```

Isso **não é erro de senha**: o pacote nem chegou ao AD. O Coolify normalmente roda em um servidor
público/VPS, e `192.168.254.200` é um endereço privado da rede interna. Credenciais corretas não
resolvem isso; é necessário:

- executar a aplicação em um servidor dentro da mesma rede/VLAN do AD;
- estabelecer VPN site-to-site ou túnel entre o servidor da aplicação e a rede `192.168.254.0/24`;
- liberar a rota/firewall entre o container e o AD nas portas 389/636;
- ou publicar um endpoint LDAPS seguro acessível pelo servidor (evite expor LDAP sem TLS).

Valide a partir do **servidor/container** onde a aplicação roda:

```bash
# Linux — teste TCP
nc -vz 192.168.254.211 389
# ou
timeout 5 bash -c '</dev/tcp/192.168.254.211/389' && echo ok

# Linux — confirme L2/ARP e rota
ip route get 192.168.254.211
ip neigh show 192.168.254.211
ping -c 2 192.168.254.211
```

```powershell
# Windows (host)
Test-NetConnection 192.168.254.211 -Port 389
```

Como interpretar:

- `ip neigh` com `REACHABLE` e porta 389 aberta: host e AD estão na mesma L2; siga para bind/Base DN.
- `ip neigh` com `FAILED`/`INCOMPLETE`, `ping` 100% perda e `No route to host`: **não há L2/rota** entre esse servidor e o AD. Confirme o IP do DC, a VLAN e o firewall. Senha/usuário não resolvem isso.
- O host alcançar o gateway e outros IPs da mesma faixa, mas não o DC, indica VLAN diferente, isolamento de porta/switch ou firewall de rede.
- Se o host alcança mas o container não, o problema está no roteamento/NAT da rede Docker do Coolify.

> Em ambientes com Coolify, execute os testes no **host** e também com `docker exec` no container da aplicação. O IP do AD deve ser o mesmo nos dois cenários.

## Diagnóstico

| Sintoma                      | Causa provável / solução                                                        |
| ---------------------------- | ------------------------------------------------------------------------------- |
| `EHOSTUNREACH`               | Sem rota da aplicação até o IP do AD. Veja “Conectividade de rede”.             |
| `ETIMEDOUT` / `AD_ERROR`     | Firewall, porta errada, controlador indisponível ou bind inválido.              |
| `AD_NOT_CONFIGURED`          | URL, Base DN, bind ou senha ausentes. Teste/importe novamente após preencher.   |
| `INVALID_CREDENTIALS`        | Senha do usuário errada ou conta não encontrada pelo filtro/Base DN.            |
| `AD_DISABLED`                | Marque **Habilitar autenticação e importação** e salve.                         |
| Importação sem usuários      | Revise a Base DN, o filtro e permissões da conta de bind.                       |
| Usuário importado sem e-mail | Preencha `mail` no AD ou configure o **Domínio de login**.                      |
| Grupo não aplicado           | Confira o nome do grupo, a prioridade e se a regra está ativa.                  |
| Base DN em branco            | Preencha, por exemplo, `DC=lansoft,DC=local`; sem ela a importação é bloqueada. |

Os testes de conexão/importação ficam registrados na auditoria (`AD_*`).
