# Regras de escala

Este documento descreve, em detalhe, como o sistema calcula e valida o plantão semanal.

## Resumo

- **Uma pessoa por semana.**
- A semana começa na **segunda-feira** e termina no **domingo às 12:00** (horário configurável).
- O rodízio é definido por **ordem** (`rotationOrder`) entre os técnicos **ativos**.
- Uma **âncora** (data + técnico) fixa o ponto de partida do ciclo.
- Técnicos do **mesmo setor** não podem ficar em **semanas consecutivas**, incluindo a volta do
  ciclo.
- Ajustes manuais são permitidos, mas passam pela mesma validação de setores.
- O histórico é **materializado** (cada semana vira um registro), então mudanças de configuração não
  reescrevem o passado.

## Semana de plantão

A unidade do plantão é a semana ISO, de segunda a domingo:

```text
segunda .......... domingo 12:00
        pertence ao técnico A
```

A segunda-feira seguinte já pertence ao próximo técnico. No calendário, **todos os dias da semana**
recebem a cor do técnico responsável por aquele período.

Datas são tratadas como **date-only em UTC** (`YYYY-MM-DD`). A passagem de plantão (domingo, 12:00)
é calculada no fuso `APP_TIMEZONE` (padrão `America/Sao_Paulo`).

## Ordem do rodízio

Cada técnico tem uma posição única (`rotationOrder`). A ordem inicial do seed é:

| Posição | Técnico   | Setor    |
| ------- | --------- | -------- |
| 1       | François  | Equipe A |
| 2       | Técnico 2 | Equipe B |
| 3       | Diniz     | Equipe A |
| 4       | Rodger    | Equipe B |

Com a âncora em **30/11/2026** e François na posição 1, o ciclo semanal fica:

| Semana (segunda) | Plantonista |
| ---------------- | ----------- |
| 30/11/2026       | François    |
| 07/12/2026       | Técnico 2   |
| 14/12/2026       | Diniz       |
| 21/12/2026       | Rodger      |
| 28/12/2026       | François    |

O ciclo se repete indefinidamente, inclusive para semanas anteriores à âncora.

## Cálculo determinístico

Para uma semana `W`:

1. Ordene os técnicos **ativos** por `rotationOrder`.
2. Encontre o índice do técnico âncora nessa lista.
3. Calcule o deslocamento em semanas entre a segunda-feira da âncora e `W`.
4. Aplique módulo positivo:
   `índice = ((índiceDoÂncora + deslocamento) % totalAtivos + totalAtivos) % totalAtivos`
5. O técnico resultante é o plantonista da semana.

Propriedades:

- **Determinístico**: mesma âncora + mesma ordem + mesmos ativos = mesmo resultado.
- **Reversível**: semanas antes da âncora continuam o ciclo para trás.
- **Sensível a ativos**: desativar um técnico muda a escala apenas das semanas ainda **não
  materializadas** e das futuras `ROTATION` recalculadas.

## Regra de alternância de setores

Com `avoidSameSector = true`, a ordem do rodízio é validada como um **ciclo fechado**:

```text
1 → 2 → 3 → 4 → (volta ao 1)
```

Para cada par consecutivo (incluindo o último → primeiro), os setores não podem ser iguais. A
comparação ignora acentos, maiúsculas/minúsculas e espaços extras.

Exemplo válido (setores alternados):

```text
François (A) → Técnico 2 (B) → Diniz (A) → Rodger (B) → François (A) ...
```

Exemplo inválido:

```text
François (A) → Diniz (A) → ...
```

Nesse caso a validação retorna erro e bloqueia o salvamento da ordem/configuração.

### Por que a volta do ciclo conta?

Porque o ciclo recomeça. Se o primeiro e o último técnicos forem do mesmo setor, eles ficarão em
semanas consecutivas na virada (última semana do ciclo e primeira do próximo). Por isso a volta é
validada.

## Ajustes manuais

Na tela **Escala do ano** é possível trocar o técnico de uma semana específica:

- a semana passa a ter `source = MANUAL`;
- a observação fica registrada;
- o ajuste **não** altera o restante do ano;
- a validação de setores é aplicada contra a **semana anterior** e a **semana seguinte**.

Se a troca colocar o mesmo setor em semanas vizinhas, o ajuste é bloqueado com uma mensagem
explicando o conflito.

Para desfazer, use **Restaurar**: a semana manual é apagada e recriada pelo rodízio padrão.

## Recalcular e limpar

| Ação                  | O que faz                                                                    | Perfil        |
| --------------------- | ---------------------------------------------------------------------------- | ------------- |
| Restaurar semana      | Remove o ajuste manual daquela semana e recria pelo rodízio.                 | Editor        |
| Limpar ajustes do ano | Remove todos os ajustes manuais do ano e recria as semanas pelo rodízio.     | Editor        |
| Recalcular ano        | Apaga **todas** as semanas do ano (inclusive manuais) e recria pelo rodízio. | Administrador |

Ao salvar **Configurações**, as semanas automáticas **futuras** são apagadas e regeneradas com a
nova âncora/ordem. Semanas passadas e ajustes manuais são preservados.

## Materialização

Cada semana consultada é persistida na tabela `Assignment` com `weekStart` único. A geração:

- cria apenas semanas ausentes (`skipDuplicates`);
- nunca sobrescreve um ajuste manual existente;
- limita o intervalo a 500 semanas por chamada (proteção);
- cobre todas as semanas que tocam um ano, inclusive a semana que começa no ano anterior.

## Casos de borda

- **Sem técnicos ativos**: a geração não cria semanas e a tela orienta a cadastrar ao menos um
  técnico ativo.
- **Âncora inativa**: não é possível desativar o técnico âncora sem antes escolher outro.
- **Ordem duplicada**: a validação bloqueia posições repetidas.
- **Troca de âncora**: apenas semanas futuras automáticas são recalculadas.
- **Técnico inativo no histórico**: continua aparecendo nas semanas antigas, mas não em novas.

## Exemplo completo

Configuração:

```text
Âncora: 2026-11-30, técnico François (posição 1)
Ativos: François (1), Técnico 2 (2), Diniz (3), Rodger (4)
Regra de setores: ativada
Setores: François/Diniz = A; Técnico 2/Rodger = B
```

Verificação do ciclo:

```text
François (A) → Técnico 2 (B)  ok
Técnico 2 (B) → Diniz (A)     ok
Diniz (A) → Rodger (B)        ok
Rodger (B) → François (A)     ok (volta do ciclo)
```

Resultado: rodízio válido e previsível, com alternância de setores em todas as semanas.
