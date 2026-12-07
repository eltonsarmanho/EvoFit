# permanent-completion Specification

**Status: aprovada em 2026-12-07**. Muda o servidor (repositório privado), o banco e o app.

## Problem Statement

A conclusão de uma data é recalculada comparando os registros com o treino como está hoje. Se o professor muda o treino, o passado muda junto. Além disso, a marca some quando o ciclo termina. O responsável decidiu: uma vez concluído, o treino nunca volta a ser não concluído.

## Goals

- [ ] A conclusão é gravada no dia em que acontece e é permanente
- [ ] Nenhuma mudança posterior altera o passado

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Desfazer uma conclusão | Contraria a decisão do responsável |
| Excluir a conta de um aluno | A exclusão apaga todos os dados dele, como hoje |
| Histórico das versões de um treino | A conclusão gravada dispensa |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Concluído é permanente | Gravado no momento em que o último exercício é registrado | Decisão do responsável em 2026-12-07 | y |
| Datas antigas | Na publicação, recebem a conclusão as que têm hoje todos os exercícios registrados | É a única informação que existe sobre o passado | y |
| Excluir um ciclo | As datas concluídas e os registros delas são mantidos, sem ciclo. O resto é apagado como hoje | "Permanente" vale também contra a exclusão de ciclo | y |
| Site: apagar ou mudar a data de um treino concluído | Recusado, com mensagem | Mesmo motivo. Hoje o site apaga o treino e as cargas | y |
| Concluído sem internet e treino alterado antes do envio | O servidor compara com o treino já alterado e pode não gravar | Caso raro. Resolver exigiria o app informar a lista que concluiu | y |

**Open questions:** none - all resolved or logged above. Todas aceitas pelo responsável.

---

## User Stories

### P1: Conclusão permanente ⭐ MVP

**User Story**: As a aluno, I want que um treino concluído continue concluído so that meu histórico não mude depois.

**Acceptance Criteria**:

1. WHEN o servidor grava um registro e com ele todos os exercícios do treino agendado passam a ter registro THEN the system SHALL gravar na data o momento da conclusão.  <!-- DONE-01 -->
2. The system SHALL informar `completed` somente a partir da conclusão gravada, sem comparar com o treino atual, de modo que uma data incompleta não vira concluída quando um exercício sai do treino.  <!-- DONE-02 -->
3. The system SHALL NOT apagar a conclusão gravada quando o treino muda, um registro é apagado ou o ciclo termina.  <!-- DONE-03 -->
4. IF alguém tenta remover, trocar ou mudar de dia uma data concluída THEN the system SHALL recusar com 409 e explicar o motivo.  <!-- DONE-04 -->
5. WHEN um ciclo é excluído THEN the system SHALL manter as datas concluídas dele e os registros delas.  <!-- DONE-05 -->
6. WHERE o calendário do mês informa `completed` the system SHALL exibir a marca de concluído no Diário e no Início, mesmo sem ciclo ativo.  <!-- DONE-06 -->
7. WHEN a mudança é publicada THEN the system SHALL gravar a conclusão das datas antigas que têm todos os exercícios registrados.  <!-- DONE-07 -->

**Independent Test**: concluir um treino, acrescentar um exercício a ele no site e ver a data continuar concluída no calendário e no Início.

---

## Edge Cases

- IF o treino não tem exercícios THEN the system SHALL NOT gravar conclusão.
- IF a gravação do registro falha THEN the system SHALL NOT gravar conclusão.

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | Primeiro caso de borda |
| Failure / partial-failure states | Segundo caso de borda |
| Idempotency / retry | DONE-01 grava uma vez, reenviar o mesmo registro não muda o momento |
| Auth boundaries | N/A because: usa as mesmas rotas e a mesma identidade |
| Concurrency / ordering | DONE-01 considera os registros já gravados, em qualquer ordem |
| Data lifecycle | DONE-03, DONE-05, DONE-07 |
| Observability | N/A because: sem métrica nova |
| External-dependency failure | N/A because: não há serviço externo |
| State-transition integrity | DONE-02, DONE-03 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| DONE-01 | P1: Permanente | Execute | Verified (servidor publicado em 2026-12-07) |
| DONE-02 | P1: Permanente | Execute | Verified (servidor publicado em 2026-12-07) |
| DONE-03 | P1: Permanente | Execute | Verified (servidor publicado em 2026-12-07) |
| DONE-04 | P1: Permanente | Execute | Verified (servidor publicado em 2026-12-07) |
| DONE-05 | P1: Permanente | Execute | Verified (servidor publicado em 2026-12-07) |
| DONE-06 | P1: Permanente | Execute | Verified (servidor publicado em 2026-12-07) |
| DONE-07 | P1: Permanente | Execute | Verified (servidor publicado em 2026-12-07) |

**Coverage:** 7 total, 7 mapped to tasks, 0 unmapped

---

## Success Criteria

- [ ] Um treino concluído continua concluído depois de o treino mudar e de o ciclo terminar
