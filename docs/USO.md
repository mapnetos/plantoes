# Guia de uso

## Entrar e sair

1. Acesse a URL do sistema.
2. Informe e-mail e senha.
3. No primeiro acesso, o sistema pede a troca da senha temporária.
4. Use **Sair** no canto superior direito para encerrar a sessão.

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
- A semana vai de **segunda a domingo**.
- O rodapé e a legenda mostram o período e quantas semanas cada técnico pegou no mês.
- Use as setas para navegar entre meses e **Hoje** para voltar ao mês atual.
- **Ver ano** abre a visão anual.
- **Imprimir** usa o layout colorido de impressão.

Em telas pequenas, o nome do técnico é omitido nas células; a cor e o tooltip continuam
identificando a pessoa.

## Calendário anual

- Exibe os 12 meses em miniaturas.
- Cada dia colorido pertence à semana do técnico correspondente.
- A legenda mostra quantas semanas cada técnico tem no ano.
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

### Âncora do rodízio

- **Segunda-feira de início**: data em que o técnico âncora começou.
- **Técnico que iniciou nesta data**: referência do ciclo.
- **Horário da passagem**: horário de domingo em que o plantão troca (padrão `12:00`).
- **Impedir semanas consecutivas do mesmo setor**: liga/desliga a regra.

Ao salvar, as semanas automáticas futuras são recalculadas. Semanas passadas e ajustes manuais são
preservados. O sistema valida a ordem completa antes de aceitar a configuração.

### Ordem do rodízio

A lista mostra a sequência atual. Para mudar a ordem, use **Reordenar** em **Técnicos**.

## Usuários (Administrador)

- **Novo usuário**: nome, e-mail, perfil, senha inicial e status.
- **Editar**: altera nome, e-mail, perfil e status.
- **Redefinir senha**: define uma senha temporária; o usuário será obrigado a trocá-la no próximo
  acesso.
- **Ativar/desativar**: bloqueia ou libera o login.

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

### Por que a semana começa na segunda-feira?

O plantão é semanal e a passagem acontece no domingo ao meio-dia. A segunda-feira seguinte já
pertence ao próximo técnico. O calendário representa a semana inteira com a cor de quem está de
plantão.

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
