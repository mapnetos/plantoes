# Guia de uso

## Entrar e sair

1. Acesse a URL do sistema.
2. Informe e-mail/senha local **ou** usuário do Active Directory (ex.: `lansoft\nome`).
3. No primeiro acesso local, o sistema pede a troca da senha temporária.
4. Use **Sair** no canto superior direito para encerrar a sessão.

Contas importadas do AD usam a senha da rede; a senha não é armazenada no sistema.

Após 5 tentativas incorretas, a conta é bloqueada por 15 minutos. O administrador pode redefinir a
senha em **Usuários**.

## Perfis de acesso

| Perfil        | Pode ver                              | Pode alterar                                        |
| ------------- | ------------------------------------- | --------------------------------------------------- |
| Visualizador  | Painel, calendários, escala, técnicos | Nada (somente leitura)                              |
| Editor        | Tudo do visualizador                  | Técnicos, escala, ajustes manuais                   |
| Administrador | Tudo                                  | Tudo, incluindo usuários, configurações e auditoria |

## Painel (Visão geral)

Mostra:

- o plantão da semana atual, com cor, setor e período;
- a data/hora da próxima passagem;
- as próximas semanas do rodízio;
- a ordem atual dos técnicos;
- indicadores de técnicos ativos, horário da troca, regra de setores e total cadastrado.

Se ainda não houver configuração, aparece um guia de primeiros passos.

## Calendário mensal

- Cada dia é pintado com a cor do técnico responsável pela semana.
- As colunas vão de **domingo a sábado**; a semana de rodízio continua de segunda a domingo e a
  virada é marcada na segunda.
- Feriados aparecem com tarja/estrela e o expediente do dia é exibido na célula.
- Clique em um dia para abrir o **painel flutuante** com técnico, setor, período, expediente,
  escala e feriado. O painel acompanha o scroll, fecha no “X”, no Esc ou com clique fora e vira
  uma folha inferior no celular.
- O rodapé e a legenda mostram o período e quantas semanas cada técnico pegou no mês.
- Use as setas para navegar entre meses e **Hoje** para voltar ao mês atual.
- **Ver ano** abre a visão anual.
- **Imprimir** usa o layout colorido de impressão.

Em telas pequenas, os chips de nome são ocultados nas células; o painel flutuante continua
disponível ao tocar no dia.

## Calendário anual

- Exibe os 12 meses em miniaturas, de domingo a sábado.
- Cada dia colorido pertence à semana do técnico correspondente; feriados levam uma estrela.
- Clique em qualquer dia para abrir o mesmo painel flutuante de detalhes.
- A legenda mostra quantas semanas cada técnico tem no ano e o total de feriados.
- Clique no nome do mês para abrir o calendário mensal daquele mês.
- **Imprimir** gera uma folha A4 paisagem com os 12 meses.

## Técnicos

### Cadastrar

1. Abra **Técnicos**.
2. Clique em **Novo técnico**.
3. Preencha nome, nome curto, setor e cor.
4. Informe e-mail/telefone se quiser (opcional).
5. Marque **Técnico ativo no rodízio**.
6. Salve.

O novo técnico entra no fim da ordem do rodízio.

### Editar

Use o ícone de lápis na lista. É possível alterar nome, setor, cor, contato, observações e status.

### Reordenar

Use as setas ao lado da posição. O sistema valida a regra de setores antes de salvar: se a troca
colocar dois técnicos do mesmo setor em semanas consecutivas, a alteração é bloqueada com uma
explicação.

### Desativar e reativar

- **Desativar** remove o técnico de novas semanas, mas preserva o histórico.
- **Reativar** volta a incluí-lo no rodízio.
- A âncora do rodízio não pode ser desativada antes de outra pessoa ser escolhida como âncora.
- É necessário manter pelo menos um técnico ativo.

### Cores

A cor é usada nos calendários e nos avatares. O sistema calcula automaticamente a cor do texto
(claro ou escuro) para manter contraste. Há uma paleta sugerida, mas qualquer cor hexadecimal
`#RRGGBB` é aceita.

## Módulo Plantões

O menu **Plantões** agrupa:

- Visão do módulo (atalhos e resumo da escala padrão);
- Calendário mensal;
- Calendário anual;
- Escala do ano;
- Feriados;
- Escalas de horário.

A estrutura foi criada como módulo para permitir adicionar outros módulos no futuro.

## Página pública de plantões

Em **Configurações → Página pública de plantões** o administrador pode:

- habilitar/desabilitar a visualização pública;
- copiar o link tokenizado;
- gerar um novo link, invalidando o anterior.

A página abre sem login em `/publico/plantoes/<token>` e mostra apenas a escala (mês, **ano**,
plantão atual, técnicos, setores, cores, feriados e horários). Não mostra e-mails, telefones, usuários, auditoria
nem configurações. A navegação é limitada ao **ano atual**; o próximo ano é liberado a partir de
julho. Detalhes em [Página pública](PAGINA-PUBLICA.md).

## Feriados

Em **Plantões → Feriados**:

1. Escolha o ano no filtro superior.
2. Cole o CSV com cabeçalho `data,dia_semana,feriado,tipo` e clique em **Importar feriados**.
3. Ou cadastre uma data manualmente no formulário ao lado.
4. Use o ícone de lixeira para remover uma data.

Exemplo:

```csv
data,dia_semana,feriado,tipo
01/01/2026,quinta-feira,Confraternização Universal,Nacional
25/12/2026,sexta-feira,Natal,Nacional
```

Datas repetidas são atualizadas. O calendário passa a destacar os feriados e usa o expediente de
feriado da escala padrão.

## Escalas de horário

Em **Plantões → Escalas de horário**:

- A escala **Plantão estendido (real)** já vem cadastrada;
- clique em **Editar** para alterar os intervalos de cada dia;
- use **Aplicar modelo** para preencher com 24×7, comercial ou estendido;
- crie uma nova escala informando nome e até três intervalos por dia;
- marque **Escala padrão** para usá-la no calendário e no painel;
- **Tornar padrão** e **Excluir** ficam disponíveis nos cartões.

Formato dos horários: `HH:MM`. Para cobertura contínua, use `00:00–23:59`. Intervalos que atravessam
a meia-noite devem ser divididos em dois.

## Escala do ano

A tela **Escala do ano** lista todas as semanas do ano com:

- número da semana ISO;
- período de segunda a domingo;
- técnico e setor;
- origem (`Rodízio` ou `Manual`);
- observação, quando houver.

### Ajustar uma semana

1. Escolha o técnico no seletor da linha.
2. Opcionalmente, escreva uma observação.
3. Clique em **Salvar**.

O ajuste vale apenas para aquela semana e é marcado como **Manual**. A regra de setores continua
sendo validada contra as semanas anterior e seguinte.

### Restaurar uma semana

Em semanas manuais, use **Restaurar** para voltar ao técnico do rodízio automático.

### Limpar ajustes do ano

**Limpar ajustes** remove todos os ajustes manuais do ano e recria as semanas pelo rodízio. Requer
perfil Editor ou Administrador.

### Recalcular o ano

**Recalcular ano** apaga todas as semanas do ano (inclusive ajustes manuais) e gera novamente pelo
rodízio. Requer Administrador. Use com cuidado.

### Distribuição

O painel lateral mostra quantas semanas cada técnico tem no ano selecionado. Isso ajuda a conferir
o equilíbrio do rodízio.

## Configurações (Administrador)

### Identidade

- **Nome da empresa**: aparece no menu, no login e no rodapé.
- **Logo**: envie PNG/JPEG/WEBP/GIF (até 300 KB) ou informe uma URL pública.
- **Paleta**: escolha um preset ou personalize as cores principal, de apoio e do menu lateral.

### Âncora do rodízio

- **Segunda-feira de início**: data em que o técnico âncora começou.
- **Técnico que iniciou nesta data**: referência do ciclo.
- **Dia da passagem**: dia da semana em que o plantão troca (padrão segunda-feira).
- **Horário da passagem**: horário da troca (padrão `10:00`).
- **Impedir semanas consecutivas do mesmo setor**: liga/desliga a regra.

### Active Directory

1. Marque **Habilitar autenticação e importação via Active Directory**.
2. Informe URL (`ldap://192.168.254.200:389`), Base DN, usuário e senha de bind.
   Em `ldap://` o sistema faz **StartTLS** automaticamente antes do bind; em `ldaps://` usa TLS direto.
3. Ajuste domínio de login, filtro e perfil padrão se necessário.
4. Clique em **Testar conexão** e depois em **Importar usuários** (os botões usam os campos
   digitados; não precisam salvar antes).
5. Se tudo estiver correto, clique em **Salvar Active Directory**.
6. Cadastre regras **grupo do AD → perfil**; a prioridade mais alta vence.
7. Use **Tornar padrão**/excluir regras conforme necessário.

Se aparecer `EHOSTUNREACH`, o servidor da aplicação não tem rota até o AD. Veja
[Active Directory](ACTIVE-DIRECTORY.md#conectividade-de-rede).

### Mudanças no AD

- **Senha:** a nova senha vale no próximo login.
- **Grupos:** o perfil é atualizado no próximo login/importação e, para sessões ativas, em até
  `AD_SESSION_REVALIDATE_MINUTES` (padrão 5 min).
- **Desativação:** novo login é bloqueado; sessões ativas caem na próxima revalidação; a importação
  também desativa a conta local.
- Se o AD ficar indisponível, as sessões existentes são mantidas e o erro é registrado.

Ao salvar, as semanas automáticas futuras são recalculadas. Semanas passadas e ajustes manuais são
preservados. O sistema valida a ordem completa antes de aceitar a configuração.

### Ordem do rodízio

A lista mostra a sequência atual. Para mudar a ordem, use **Reordenar** em **Técnicos**.

## Usuários (Administrador)

- **Novo usuário**: nome, e-mail, perfil, senha inicial e status.
- **Editar**: altera nome, e-mail, perfil e status.
- **Redefinir senha**: define uma senha temporária; o usuário será obrigado a trocá-la no próximo
  acesso (indisponível para contas do Active Directory).
- **Ativar/desativar**: bloqueia ou libera o login.
- Contas importadas do AD aparecem com o selo **AD**; a senha é gerenciada na rede.

Proteções:

- você não pode remover seu próprio perfil de administrador;
- você não pode desativar a própria conta;
- o sistema impede remover o último administrador ativo;
- e-mails são únicos entre usuários e técnicos.

## Auditoria (Administrador)

Registra, entre outros:

- login com sucesso e falha;
- logout;
- troca e redefinição de senha;
- criação, edição, movimentação, desativação e reativação de técnicos;
- ajustes manuais e recálculos de escala;
- alterações de configuração;
- criação/edição de usuários.

Filtros:

- busca por e-mail, ação, entidade ou ID;
- filtro por ação;
- paginação.

Os detalhes ficam em um bloco expansível. A auditoria não armazena senhas.

## Minha conta

**Alterar senha** exige a senha atual, uma nova senha com 12+ caracteres contendo letra e número, e
a confirmação. A nova senha precisa ser diferente da atual.

## Tema e acessibilidade

- O botão de sol/lua alterna entre tema claro e escuro; a preferência fica no navegador.
- Há link “Pular para o conteúdo”.
- Formulários têm rótulos, mensagens de erro e foco no primeiro campo inválido.
- Tabelas têm cabeçalhos e rótulos por célula em telas pequenas.
- O layout respeita `prefers-reduced-motion`.

## Impressão

- **Calendário mensal**: uma página por mês, com cores.
- **Calendário anual**: A4 paisagem com os 12 meses.
- **Escala do ano**: tabela de semanas.
- O CSS de impressão remove menus, botões e avisos e preserva as cores com
  `print-color-adjust: exact`.

## Dúvidas frequentes

### Por que a semana de rodízio começa na segunda-feira?

O plantão é semanal e a passagem padrão acontece na **segunda às 10:00**. A segunda-feira seguinte
já pertence ao próximo técnico. O calendário representa a semana inteira com a cor de quem está de
plantão. A **exibição** das colunas vai de domingo a sábado, mas a atribuição continua ancorada na
segunda-feira.

### O que acontece se eu mudar a âncora?

As semanas automáticas futuras são recalculadas. O histórico passado e os ajustes manuais ficam como
estão.

### Posso ter dois técnicos do mesmo setor em semanas seguidas?

Somente se a regra **Impedir semanas consecutivas do mesmo setor** estiver desligada ou se um ajuste
manual for feito com a regra desligada. Com a regra ligada, o sistema bloqueia.

### Por que o técnico inativo aparece na escala antiga?

Porque o histórico é preservado. Ele não aparece em novas semanas nem no seletor de ajustes, exceto
se já estiver naquela semana.

### Como faço o plantão voltar a ser automático?

Use **Restaurar** na semana ou **Limpar ajustes** no ano.
