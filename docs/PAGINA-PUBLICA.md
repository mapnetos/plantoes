# Página pública de plantões

A página pública permite compartilhar a escala com qualquer pessoa **sem login**, por meio de um
link tokenizado.

## Habilitar

1. Entre como administrador.
2. Abra **Configurações → Página pública de plantões**.
3. Marque **Habilitar página pública**.
4. Clique em **Salvar configurações**.
5. Copie o link exibido no campo **Link para compartilhar**.

Formato:

```text
https://seu-dominio/publico/plantoes/<token>
https://seu-dominio/publico/plantoes/<token>/ano
```

O token é gerado automaticamente, é aleatório e não pode ser adivinhado. Quem tiver o link consegue
visualizar a escala.

## O que a página mostra

- mês atual, com navegação para mês anterior/próximo;
- **visão anual** com os 12 meses em miniaturas;
- cartão **Plantão atual** também na visão anual;
- domingo como primeira coluna;
- técnico, setor e cor de cada semana;
- expediente do dia;
- feriados cadastrados;
- plantão atual e próximas semanas;
- painel flutuante ao clicar em um dia.

## Limite de navegação

A página pública mostra somente o **ano atual**. O **próximo ano** é liberado apenas a partir de
**julho** (6 meses antes de janeiro). Anos anteriores e anos além desse limite não podem ser
acessados, inclusive por URL manual (`?year=...`): o sistema normaliza para o intervalo permitido.
As setas de navegação ficam desabilitadas nos limites.

## O que ela não mostra

- e-mails, telefones ou observações de técnicos;
- usuários, perfis, auditoria ou configurações;
- nenhum link administrativo ou formulário de edição.

A página é marcada com `noindex, nofollow, noarchive` e o `robots.txt` bloqueia indexação.

## Desabilitar ou revogar

- **Desmarcar Habilitar página pública** e salvar: o link deixa de abrir (retorna 404).
- **Gerar novo link**: invalida imediatamente o token anterior. Use quando o link vazar ou for
  compartilhado com pessoas que não devem mais ver a escala.
- Ao desabilitar, o token é preservado; ao reabilitar, o mesmo link volta a funcionar.
- Para revogar definitivamente, gere um novo link.

## Segurança

- A página é somente leitura (`GET`).
- O token aparece na URL; trate o link como uma credencial de acesso.
- Não há sessão, cookie de login ou CSRF na visualização.
- A página continua sujeita ao rate limit global.
- Se a empresa usa logo externa, o navegador do visitante fará a requisição para o host da imagem.

## Solução de problemas

| Sintoma                             | Verificação                                                                                                                   |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Link retorna 404                    | A opção está salva como habilitada? O token foi regenerado?                                                                   |
| Link aponta para host/porta errados | O link é montado a partir do host público da requisição (`X-Forwarded-Host`); confira o domínio configurado no proxy/Coolify. |
| Página sem escala                   | Confirme técnicos ativos e configuração da âncora.                                                                            |
| Feriados não aparecem               | Importe os feriados em **Plantões → Feriados**.                                                                               |
