# single-load Specification

**Status: aprovada em 2026-12-11** (protótipo v2 aprovado pelo responsável). Muda só o app. Troca a tabela do treino normal por um campo de carga com "−" e "+" e uma fileira de botões numerados centralizada, como na pirâmide. Substitui SETLAY-01, SETLAY-02 e as regras de uma carga por série de `workout-table` para o treino normal. A pirâmide, o envio, a fila, o vídeo e o descanso continuam como estão.

## Problem Statement

O treino normal ("10 a 12", "12") usa uma tabela com uma linha por série, cada uma com seu campo de carga. O responsável quer um único campo de carga com "−" e "+", e as séries como botões numerados centralizados abaixo dele, iguais aos da pirâmide.

## Goals

- [ ] Treino normal: um campo "Carga (kg)" com "−" e "+", e os botões numerados das séries abaixo, centralizados
- [ ] Uma carga vale para todas as séries, e o envio ao servidor continua igual

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Mudar a pirâmide | Já aprovada em `set-layout` |
| Carga diferente por série no treino normal | Quem precisa disso recebe o exercício como pirâmide |
| Mudar envio, rascunho, fila, vídeo ou descanso | Nada disso depende do layout. O rascunho segue guardando um texto por série |
| "−" e "+" na pirâmide | O responsável pediu só para o treino normal |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| O que é treino normal | O que não é pirâmide (`isPyramid(planned_reps)` falso) | Mesma regra de `set-layout` | y |
| Passo de "−" e "+" | 2,5 kg. Com o campo vazio, o primeiro "+" parte da carga "Anterior" (ou de 0 sem "Anterior"). "−" para em 0 e fica desativado com o campo vazio ou em 0. "+" para em 999 | Anilhas de academia andam de 2,5 em 2,5 kg. Protótipo aprovado | y |
| Campo com texto inválido | "−" e "+" ficam desativados até o texto ficar válido | Evita trocar em silêncio o que o aluno digitou | y |
| Uma carga vale para todas as séries | O campo escreve a mesma carga nas séries. Um rascunho ou registro com cargas diferentes por série mostra e envia a carga da primeira série | Pedido do responsável. Quem varia a carga usa pirâmide | y |
| "Anterior" | Texto pequeno e centralizado logo abaixo do rótulo "Carga (kg)". Se a última sessão teve cargas diferentes, aparece por extenso ("10-20-30 kg") | Protótipo aprovado | y |
| Alvo de toque de "−" e "+" | 52 pt de largura e no mínimo `minTouch` de altura | Mínimo de 44 pt da Apple e 48 dp do Material, com folga para a mão suada ([Apple HIG, Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)) | y |
| Botões numerados | Os mesmos de `set-layout` (centralizados, quebram de linha, verde com número e marca no canto, "Toque no número ao terminar a série") | Pedido do responsável | y |
| Borda de destaque do campo | Borda `primary` mais grossa enquanto o campo está vazio e ainda há série não concluída | Indica por onde começar | y |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Treino normal com uma carga e séries embaixo ⭐ MVP

**User Story**: As a aluno, I want digitar a carga uma vez e marcar as séries em botões numerados so that o card fique simples.

**Acceptance Criteria**:

1. WHERE o exercício não é pirâmide THEN the system SHALL exibir o rótulo "Carga (kg)" centralizado, "Anterior: <carga>" ou "Anterior: —" centralizado abaixo dele, um único campo de carga entre os botões "−" e "+", uma linha "Vale para todas as séries. Vazio é peso corporal." e, abaixo, a fileira de botões numerados das séries, e SHALL NOT exibir tabela, cabeçalho de colunas nem um campo por série.  <!-- SINGLE-01 -->
2. The system SHALL exibir a fileira de botões numerados (um por série, `setCount`) centralizada, quebrando de linha quando não cabe, com a dica "Toque no número ao terminar a série", e o botão N SHALL alternar a conclusão da série N como em TRAIN-09 e TRAIN-45 (marca, vibração, descanso). Concluído fica verde com o número visível e uma marca no canto, como em SETLAY-13.  <!-- SINGLE-02 -->
3. WHEN o aluno digita no campo THEN the system SHALL guardar o mesmo texto em todas as séries do exercício (TRAIN-16) e SHALL abrir o teclado decimal.  <!-- SINGLE-03 -->
4. WHEN o aluno toca em "+" THEN the system SHALL somar 2,5 kg à carga do campo, partindo da carga "Anterior" (ou de 0) quando o campo está vazio, escrevendo com vírgula, sem passar de 999 kg, e WHEN toca em "−" THEN the system SHALL subtrair 2,5 kg sem passar de 0.  <!-- SINGLE-04 -->
5. WHILE a carga é 0 ou o campo está vazio THEN the system SHALL desativar "−". WHILE a carga chega a 999 kg THEN the system SHALL desativar "+". WHILE o texto é inválido THEN the system SHALL desativar os dois.  <!-- SINGLE-05 -->
6. IF a carga é inválida THEN the system SHALL exibir "Carga: informe uma carga válida (0 a 999 kg).", destacar o campo e SHALL NOT permitir concluir o exercício (SETROW-04).  <!-- SINGLE-06 -->
7. The system SHALL dar ao campo o rótulo "Carga (kg)" com a dica "Vale para todas as séries. Deixe vazio para peso corporal.", aos botões os rótulos "Diminuir carga em 2,5 kg" e "Aumentar carga em 2,5 kg", e ao botão numerado "Série N" com o estado concluído. O campo vazio SHALL mostrar o texto "Corpo".  <!-- SINGLE-07 -->
8. The system SHALL manter o envio como em `workout-table` (SETROW-06): uma carga igual em todas as séries vai como um valor (`"20"`), vazio vai como peso corporal, e a prescrição vai em `reps_completed`.  <!-- SINGLE-08 -->
9. WHEN um rascunho ou um registro do servidor tem cargas diferentes por série num exercício que não é pirâmide THEN the system SHALL mostrar no campo a carga da primeira série e SHALL guardar e enviar essa carga em todas as séries.  <!-- SINGLE-09 -->
10. WHILE a letra está em `largeText` ou mais THEN the system SHALL manter o campo entre "−" e "+" na mesma linha e a fileira de números SHALL quebrar de linha mantendo-se centralizada.  <!-- SINGLE-10 -->

**Independent Test**: abrir "Flexão de joelho" 3 séries, tocar em "+" duas vezes, ver 5 kg (ou 2,5 e 5 com "Anterior" vazio), tocar no número 1 e ver o botão verde.

---

## Edge Cases

- WHEN o exercício tem uma só série THEN the system SHALL exibir um único botão numerado "1".
- WHEN o texto do campo usa ponto ("17.5") THEN the system SHALL aceitá-lo e "+" SHALL escrever "20".
- WHEN "Anterior" é "10-20-30kg" e o campo está vazio THEN "+" SHALL partir de 10.
- WHEN o exercício está concluído e o aluno muda a carga THEN the system SHALL marcar "Alterado" como em TRAIN-16.

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | SINGLE-04 a SINGLE-06: 0 a 999 kg, uma casa decimal (SETROW-03) |
| Failure / partial-failure states | N/A because: a tela não faz chamadas novas. Erros de envio seguem TOG-* |
| Idempotency / retry | N/A because: o envio continua o mesmo upsert por exercício |
| Auth boundaries | N/A because: mesmas rotas e mesma sessão |
| Concurrency / ordering | Toques em "−" e "+" e a digitação seguem a fila serial do rascunho (TRAIN-16) |
| Data lifecycle | SINGLE-09: rascunhos e itens da fila existentes continuam válidos, o formato salvo não muda |
| Observability | N/A because: o app não tem coleta de métricas |
| External-dependency failure | N/A because: nenhuma dependência externa nova |
| State-transition integrity | SINGLE-02 reaproveita SETROW-10, SETROW-11 e TOG-08 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| SINGLE-01 | P1: Treino normal com uma carga e séries embaixo | Specify | Implemented |
| SINGLE-02 | P1: Treino normal com uma carga e séries embaixo | Specify | Implemented |
| SINGLE-03 | P1: Treino normal com uma carga e séries embaixo | Specify | Implemented |
| SINGLE-04 | P1: Treino normal com uma carga e séries embaixo | Specify | Implemented |
| SINGLE-05 | P1: Treino normal com uma carga e séries embaixo | Specify | Implemented |
| SINGLE-06 | P1: Treino normal com uma carga e séries embaixo | Specify | Implemented |
| SINGLE-07 | P1: Treino normal com uma carga e séries embaixo | Specify | Implemented |
| SINGLE-08 | P1: Treino normal com uma carga e séries embaixo | Specify | Implemented |
| SINGLE-09 | P1: Treino normal com uma carga e séries embaixo | Specify | Implemented |
| SINGLE-10 | P1: Treino normal com uma carga e séries embaixo | Specify | Implemented |
