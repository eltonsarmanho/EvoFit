# exercise-toggle Specification

**Status: aprovada em 2026-12-07.** Muda o app e usa o registro do dia informado pelo servidor (session-load). Substitui o avanço automático de TRAIN-12, a repetição de "Concluir exercício" de TRAIN-15 e os estados de TRAIN-27.

## Problem Statement

O aluno não consegue desfazer um "Concluir exercício" tocado por engano. E o último toque conclui o treino para sempre, sem perguntar.

## Goals

- [ ] O aluno marca e desmarca um exercício enquanto o treino não está concluído
- [ ] O treino só é concluído depois que o aluno confirma

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Desfazer um treino já confirmado | A conclusão é permanente (permanent-completion) |
| Mudar o site | O pedido é sobre o app |
| Desmarcar sem internet um exercício já enviado | Exigiria uma fila de exclusões para um caso raro |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| "N exercícios" do pedido | Todos os exercícios do treino | Só assim o treino é concluído (DIARY-40) | y |
| Formato da confirmação | Janela de confirmação do próprio sistema sobre o treino, não uma tela nova | Padrão de confirmação do [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/alerts) e do [Material Design 3](https://m3.material.io/components/dialogs/overview) | y |
| Desmarcar um exercício já enviado | Precisa de internet. Sem envio, funciona sem internet | O toque por engano costuma ser desfeito antes do envio ou com a conexão ainda ativa | y |
| Pergunta ao desmarcar | Nenhuma. As cargas e as séries continuam na tela | Desfazer não apaga o que o aluno digitou | y |
| Registro feito em outro aparelho, sem internet e sem cópia guardada | O app não o conta, e a confirmação pode não aparecer | Não há como saber sem ler o servidor | y |
| Depois de concluir | O app fica no mesmo exercício | Escolha do responsável em 2026-12-07. Pular para o próximo faria o segundo toque cair em outro exercício | y |
| Rótulo | "Concluído" em verde e "Não concluído" em cinza. O estado do envio fica numa linha abaixo | Pedido do responsável. O envio continua visível (TRAIN-26) | y |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Marcar e desmarcar ⭐ MVP

**User Story**: As a aluno, I want desmarcar um exercício so that um toque errado não fique no meu treino.

**Acceptance Criteria**:

1. WHILE um exercício não está concluído the system SHALL exibir o botão "Concluir exercício".  <!-- TOG-01 -->
2. WHILE um exercício está concluído e o treino não está concluído the system SHALL exibir o botão "Desmarcar exercício" no lugar de "Concluir exercício".  <!-- TOG-02 -->
3. WHEN o aluno toca em "Desmarcar exercício" de um exercício cujo envio nunca foi tentado THEN the system SHALL tirá-lo da fila e exibir "Não concluído", mantendo as cargas e as séries, mesmo sem internet.  <!-- TOG-03 -->
4. WHEN o aluno toca em "Desmarcar exercício" de um exercício que pode estar no servidor THEN the system SHALL apagar o registro no servidor e só então exibir "Não concluído".  <!-- TOG-04 -->
5. IF falta internet para desmarcar um exercício que pode estar no servidor THEN the system SHALL mantê-lo concluído e exibir "Precisa de internet para desmarcar.".  <!-- TOG-05 -->
6. IF o servidor não confirma a exclusão THEN the system SHALL manter o exercício concluído e exibir "Não foi possível desmarcar. Tente de novo.".  <!-- TOG-06 -->
7. WHILE o exercício está sendo enviado the system SHALL desabilitar "Desmarcar exercício".  <!-- TOG-07 -->
8. WHEN o aluno altera a carga ou as séries de um exercício concluído THEN the system SHALL exibir "Salvar alteração" para reenviá-lo.  <!-- TOG-08 -->
9. WHERE o treino lido, do servidor ou da cópia guardada, informa um registro do dia the system SHALL exibir o exercício como concluído, salvo se o aparelho tiver uma mudança dele feita depois dessa leitura. Uma leitura mais nova sem o registro o exibe como "Não concluído".  <!-- TOG-09 -->
10. WHILE um exercício está concluído the system SHALL exibir o rótulo verde "Concluído", com "Pendente de envio", "Enviando…" ou "Salvo no servidor" abaixo, e SHALL contá-lo na barra de progresso.  <!-- TOG-14 -->
11. WHILE um exercício não está concluído the system SHALL exibir o rótulo cinza "Não concluído".  <!-- TOG-15 -->
12. WHEN o aluno conclui um exercício THEN the system SHALL permanecer nele.  <!-- TOG-16 -->

**Independent Test**: concluir um exercício, desmarcar e ver o dia no Diário sem a carga dele.

### P1: Confirmar a conclusão do treino ⭐ MVP

**User Story**: As a aluno, I want confirmar o fim do treino so that ele não seja concluído por engano.

**Acceptance Criteria**:

1. WHEN o aluno toca em "Concluir exercício" no único exercício que falta THEN the system SHALL perguntar "Concluir o treino?", com o texto "Você marcou os N exercícios. Depois de confirmar, não dá para desmarcar. As cargas ainda podem ser corrigidas." e os botões "Voltar" e "Concluir treino", sem gravar nem enviar o exercício.  <!-- TOG-10 -->
2. WHEN o aluno toca em "Concluir treino" THEN the system SHALL concluir o último exercício e enviá-lo.  <!-- TOG-11 -->
3. IF o aluno toca em "Voltar" ou fecha a pergunta THEN the system SHALL manter o último exercício como "Não concluído", com as cargas e as séries.  <!-- TOG-12 -->
4. WHILE o treino está concluído the system SHALL NOT oferecer "Desmarcar exercício".  <!-- TOG-13 -->

**Independent Test**: marcar todos menos um, tocar no último, tocar em "Voltar" e ver o treino não concluído no Diário.

---

## Edge Cases

- IF o treino tem um único exercício THEN the system SHALL perguntar antes de concluí-lo.
- WHILE a exclusão está em andamento the system SHALL ignorar novos toques no mesmo exercício.
- WHILE a exclusão está em andamento the system SHALL perguntar antes de concluir o último dos outros, porque a exclusão ainda pode falhar.
- WHEN o aluno descarta uma alteração recusada de um exercício que o servidor já tem THEN the system SHALL mantê-lo concluído.
- WHILE o treino não foi relido depois desse descarte the system SHALL NOT gravar alteração do exercício e SHALL dizer "Conecte-se à internet para carregar o que está salvo antes de alterar.".
- IF outro aluno entra antes da resposta THEN the system SHALL descartar o resultado.
- IF o servidor responde que o treino já foi concluído THEN the system SHALL manter o exercício concluído e exibir "Este treino já foi concluído.".

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | TOG-10 só aparece com cargas válidas, como hoje (TRAIN-08) |
| Failure / partial-failure states | TOG-05, TOG-06 |
| Idempotency / retry | Apagar um registro que já não existe conta como confirmado |
| Auth boundaries | N/A because: usa a mesma sessão e as rotas do próprio aluno |
| Concurrency / ordering | TOG-07, segundo caso de borda |
| Data lifecycle | TOG-03, TOG-04 |
| Observability | N/A because: o app não tem coleta de métricas |
| External-dependency failure | N/A because: não há serviço externo |
| State-transition integrity | TOG-10, TOG-12, TOG-13 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| TOG-01 | P1: Marcar | Execute | Implementado |
| TOG-02 | P1: Marcar | Execute | Implementado |
| TOG-03 | P1: Marcar | Execute | Implementado |
| TOG-04 | P1: Marcar | Execute | Implementado |
| TOG-05 | P1: Marcar | Execute | Implementado |
| TOG-06 | P1: Marcar | Execute | Implementado |
| TOG-07 | P1: Marcar | Execute | Implementado |
| TOG-08 | P1: Marcar | Execute | Implementado |
| TOG-09 | P1: Marcar | Execute | Implementado |
| TOG-14 | P1: Marcar | Execute | Implementado |
| TOG-15 | P1: Marcar | Execute | Implementado |
| TOG-16 | P1: Marcar | Execute | Implementado |
| TOG-10 | P1: Confirmar | Execute | Implementado |
| TOG-11 | P1: Confirmar | Execute | Implementado |
| TOG-12 | P1: Confirmar | Execute | Implementado |
| TOG-13 | P1: Confirmar | Execute | Implementado |

**Coverage:** 16 total, tarefas implícitas, uma por commit

---

## Success Criteria

- [ ] Um toque errado é desfeito sem ajuda do professor
- [ ] Nenhum treino é concluído sem a confirmação do aluno
