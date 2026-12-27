# set-layout Specification

**Status: aprovada em 2026-12-10** (protótipo aprovado pelo responsável, com o ajuste do texto "Obs"). Muda só o app. Ajusta o cartão de `workout-table`: tira a coluna "Reps" do treino normal, dá à pirâmide o seu próprio layout e limpa o texto da prescrição. Envio, fila, rascunho, conclusão, vídeo e descanso continuam como estão.

## Problem Statement

A pirâmide (por exemplo "12-10-10-8") usa a mesma tabela do treino normal, com uma coluna "Reps" que repete a prescrição já escrita no cartão. O responsável quer a pirâmide como uma lista de cargas por repetição com botões numerados no centro, e o treino normal sem a coluna "Reps". O texto da prescrição ainda traz "Obs:" na frente da observação.

## Goals

- [ ] Treino normal: tabela Série, Anterior, KG e marca, sem "Reps"
- [ ] Treino piramidal: um campo "Carga da repetição N (kg)" por série e uma fileira de botões numerados centralizada
- [ ] A prescrição aparece sem o rótulo "Obs:"

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Botões "+" e "−" | Já removidos por `workout-table`, e continuam fora |
| Botões numerados centralizados no treino normal | O responsável aprovou a marca na linha, com a coluna Série dando o número |
| Mudar o texto salvo no servidor ou no site | "Obs:" é a convenção do site. O app só deixa de mostrar o rótulo |
| Mudar envio, rascunho, fila, vídeo ou descanso | Nada disso depende do layout |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| O que é pirâmide | O que `isPyramid(planned_reps)` já decide (valores separados por `-`) | Mesma regra do envio e de TRAIN-06 | y |
| "Anterior" na pirâmide | Texto pequeno à direita do rótulo de cada campo, "Anterior: 30 kg" ou "Anterior: —" | Não perder o que o cartão mostra hoje | y |
| Reps na pirâmide | Não há coluna nem texto por série. A prescrição está na linha de detalhes do cartão | Pedido do responsável | y |
| Dica sob os campos da pirâmide | Uma linha "Toque no número ao terminar a série" acima dos botões, em texto pequeno e centralizado | Diz ao aluno para que servem os números, sem ele precisar descobrir ([Apple HIG, Writing](https://developer.apple.com/design/human-interface-guidelines/writing)) | y |
| Marca concluída na pirâmide | Fundo verde, número visível e uma marca de confirmação no canto | A cor não pode ser a única pista ([Apple HIG, Color](https://developer.apple.com/design/human-interface-guidelines/color) e [WCAG 1.4.1](https://www.w3.org/WAI/WCAG21/Understanding/use-of-color.html)) | y |
| Botões numerados | Fileira centralizada na horizontal, quebrando em outra linha quando não cabe | Pedido do responsável e texto grande (HARD-*) | y |
| "Obs:" | Remove só o rótulo no começo de um trecho da linha de detalhes (`Obs: Referencia...` vira `Referencia...`). Os outros trechos e o resto do texto ficam como o servidor mandou | Pedido do responsável em 2026-12-10 | y |
| Descanso (`Descanso: 60s`) | A leitura do tempo (TRAIN-44) continua pelo texto original do servidor | O ajuste é só de exibição | y |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Treino normal sem a coluna Reps ⭐ MVP

**User Story**: As a aluno, I want ver a tabela sem repetir as repetições so that sobra espaço para a carga.

**Acceptance Criteria**:

1. WHERE o exercício não é pirâmide THEN the system SHALL exibir uma linha por série com Série, Anterior, KG e a marca de concluir, sob um cabeçalho com esses quatro nomes, e SHALL NOT exibir a coluna "Reps".  <!-- SETLAY-01 -->
2. WHILE a letra está em `largeText` ou mais THEN the system SHALL empilhar cada série do exercício normal com "Série N", "Anterior" e "KG" e SHALL NOT escrever "Reps".  <!-- SETLAY-02 -->

**Independent Test**: abrir um exercício "10 a 12" de 3 séries e ver três linhas sem coluna "Reps".

### P1: Pirâmide em lista de cargas ⭐ MVP

**User Story**: As a aluno, I want digitar uma carga por repetição e marcar cada série num botão numerado so that a pirâmide fique clara.

**Acceptance Criteria**:

1. WHERE o exercício é pirâmide THEN the system SHALL exibir um campo por série, na ordem, com o rótulo "Carga da repetição N (kg)" e, à direita do rótulo, "Anterior: <carga>" ou "Anterior: —", e SHALL NOT exibir cabeçalho de colunas.  <!-- SETLAY-10 -->
2. WHERE o exercício é pirâmide THEN the system SHALL exibir, abaixo dos campos, uma fileira de botões numerados 1, 2, 3 e assim por diante, um por série, centralizada na horizontal, que quebra em outra linha quando não cabe.  <!-- SETLAY-11 -->
3. WHEN o aluno toca no botão N THEN the system SHALL alternar a conclusão da série N com as regras de TRAIN-09 e TRAIN-45 (marca, vibração, descanso).  <!-- SETLAY-12 -->
4. WHILE a série N está concluída THEN the system SHALL exibir o botão N preenchido de verde (`success`), com o número visível e uma marca de confirmação no canto, e o campo N SHALL continuar editável como em TRAIN-16.  <!-- SETLAY-13 -->
5. WHILE a carga N está vazia THEN the system SHALL mostrar como dica a carga digitada mais próxima acima, ou "Corpo", com a mesma dica de leitura de SETROW-05.  <!-- SETLAY-14 -->
6. IF a carga N é inválida THEN the system SHALL exibir "Repetição N: informe uma carga válida (0 a 999 kg).", destacar o campo e SHALL NOT permitir concluir o exercício (SETROW-04).  <!-- SETLAY-15 -->
7. The system SHALL dar ao campo o rótulo de acessibilidade "Carga da repetição N (kg)" e ao botão "Série N" com o estado concluído, e a primeira série não concluída SHALL ter o campo com a borda de destaque (`primary`, mais grossa). *Substituído por UXS-45 (ux-simplification): nenhum campo de pirâmide é mais destacado.*  <!-- SETLAY-16 -->
8. The system SHALL manter a carga, o rascunho e o envio da pirâmide como em `workout-table` (SETROW-06, SETROW-07, SETROW-12).  <!-- SETLAY-17 -->

**Independent Test**: abrir "Mesa flexora" 12-10-10-8, ver quatro campos e os botões 1 a 4 no centro, digitar a carga da repetição 2 e tocar no botão 1.

### P1: Prescrição sem "Obs:" ⭐ MVP

**User Story**: As a aluno, I want ler a observação do professor sem o rótulo "Obs" so that o texto fique direto.

**Acceptance Criteria**:

1. WHEN o cartão mostra a linha de detalhes THEN the system SHALL omitir o rótulo "Obs:" no começo do trecho da observação, deixando "Referencia ciclo anterior: 45kg" e os demais trechos como o servidor mandou.  <!-- SETLAY-20 -->
2. The system SHALL continuar lendo o descanso (TRAIN-44) do texto original dos detalhes.  <!-- SETLAY-21 -->

**Independent Test**: abrir um exercício cujos detalhes são "Series: 4 | Reps: 12-10-10-8 | Descanso: 60s | Obs: Referencia ciclo anterior: 45kg" e ver "Series: 4 | Reps: 12-10-10-8 | Descanso: 60s | Referencia ciclo anterior: 45kg".

---

## Edge Cases

- WHEN o texto da observação contém "Obs:" no meio de uma frase THEN the system SHALL deixá-lo como está, e só remove o rótulo no começo de um trecho.
- WHEN os detalhes são só "Obs: texto" THEN the system SHALL exibir "texto".
- WHEN o exercício piramidal tem uma só carga ou duas THEN the system SHALL exibir tantos campos e botões quantas as séries (`setCount`).
- WHEN os botões não cabem numa linha (muitas séries ou letra grande) THEN the system SHALL quebrar a fileira mantendo-a centralizada, com alvo de toque de pelo menos `minTouch`.
- WHEN o exercício é pirâmide e o aluno usa letra grande THEN the system SHALL manter os campos empilhados, cada um na largura total.

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | SETLAY-15, as mesmas regras de SETROW-03 e SETROW-04 |
| Failure / partial-failure states | N/A because: a tela não faz chamadas novas. Erros de envio seguem TOG-* |
| Idempotency / retry | N/A because: o envio continua o mesmo upsert por exercício |
| Auth boundaries | N/A because: mesmas rotas e mesma sessão |
| Concurrency / ordering | Toques seguem a fila serial do rascunho (TRAIN-16) |
| Data lifecycle | SETLAY-17: rascunhos e itens da fila existentes continuam válidos, nada muda no formato salvo |
| Observability | N/A because: o app não tem coleta de métricas |
| External-dependency failure | N/A because: nenhuma dependência externa nova |
| State-transition integrity | SETLAY-12 e SETLAY-13 reaproveitam SETROW-10, SETROW-11 e TOG-08 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| SETLAY-01 | P1: Treino normal sem a coluna Reps | Specify | Implemented |
| SETLAY-02 | P1: Treino normal sem a coluna Reps | Specify | Implemented |
| SETLAY-10 | P1: Pirâmide em lista de cargas | Specify | Implemented |
| SETLAY-11 | P1: Pirâmide em lista de cargas | Specify | Implemented |
| SETLAY-12 | P1: Pirâmide em lista de cargas | Specify | Implemented |
| SETLAY-13 | P1: Pirâmide em lista de cargas | Specify | Implemented |
| SETLAY-14 | P1: Pirâmide em lista de cargas | Specify | Implemented |
| SETLAY-15 | P1: Pirâmide em lista de cargas | Specify | Implemented |
| SETLAY-16 | P1: Pirâmide em lista de cargas | Specify | Implemented |
| SETLAY-17 | P1: Pirâmide em lista de cargas | Specify | Implemented |
| SETLAY-20 | P1: Prescrição sem "Obs:" | Specify | Implemented |
| SETLAY-21 | P1: Prescrição sem "Obs:" | Specify | Implemented |
