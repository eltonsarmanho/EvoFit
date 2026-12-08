# completed-day-content Specification

**Status: aprovada em 2026-12-07**. Muda o servidor (repositório privado) e o banco. O app não muda.

## Problem Statement

A marca de concluído já é permanente, mas o conteúdo do dia não. Se o professor edita o treino, um exercício retirado some do dia concluído junto com a carga, e um novo aparece como pendente. Os registros desse dia também podem ser apagados.

## Goals

- [ ] Um dia concluído mostra para sempre os exercícios que tinha
- [ ] Um erro de digitação na carga pode ser corrigido, mas o registro não é apagado

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Congelar um dia incompleto | Ele continua seguindo o treino, como hoje |
| Prazo para corrigir uma carga | Não foi pedido |
| Mostrar quem corrigiu e quando | Não foi pedido |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Conteúdo do dia concluído | Guardado no momento da conclusão | Decisão do responsável em 2026-12-07 | y |
| Registros do dia concluído | Podem ser corrigidos, não apagados | Decisão do responsável em 2026-12-07 | y |
| Nome do treino, nome e vídeo do exercício | Mostram os atuais | Corrigir um nome ou trocar um vídeo ruim deve valer também no histórico | y |
| Deixar a carga em branco | É uma correção permitida | Em branco significa peso do corpo | y |
| Datas já concluídas na publicação | Guardam os exercícios atuais do treino e os que têm registro no dia | É a única informação que existe sobre elas | y |

**Open questions:** none - all resolved or logged above. Todas aceitas pelo responsável.

---

## User Stories

### P1: Dia concluído congelado ⭐ MVP

**User Story**: As a aluno, I want que um dia concluído continue como eu o fiz so that meu histórico seja fiel.

**Acceptance Criteria**:

1. WHEN o servidor grava a conclusão de uma data THEN the system SHALL guardar na data os exercícios daquele momento, com ordem, séries, repetições e orientações.  <!-- DAY-01 -->
2. WHILE uma data está concluída the system SHALL mostrar os exercícios guardados no app, no site, no PDF e na progressão de carga, ainda que o treino mude.  <!-- DAY-02 -->
3. WHEN alguém corrige o registro de um exercício guardado de uma data concluída THEN the system SHALL aceitar a correção, mesmo que o exercício tenha saído do treino.  <!-- DAY-03 -->
4. IF alguém tenta apagar um registro de uma data concluída THEN the system SHALL recusar com 409 e explicar o motivo.  <!-- DAY-04 -->
5. IF chega para uma data concluída o registro de um exercício que não está entre os guardados THEN the system SHALL recusar sem mudar a data.  <!-- DAY-05 -->
6. WHILE uma data não está concluída the system SHALL continuar mostrando o treino atual e permitindo apagar registros.  <!-- DAY-06 -->
7. WHEN a mudança é publicada THEN the system SHALL guardar os exercícios das datas já concluídas.  <!-- DAY-07 -->

**Independent Test**: concluir um treino, retirar um exercício dele no site, abrir o dia no app e ver o exercício e a carga. Corrigir a carga e ver o novo valor.

---

## Edge Cases

- IF a gravação do registro que conclui a data falha THEN the system SHALL NOT guardar a conclusão nem os exercícios.
- IF uma data concluída não tem exercícios guardados THEN the system SHALL mostrar o treino atual.

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | DAY-05 |
| Failure / partial-failure states | Primeiro caso de borda |
| Idempotency / retry | DAY-01 guarda uma única vez, junto com a conclusão. Reenviar um registro é uma correção (DAY-03) |
| Auth boundaries | N/A because: usa as mesmas rotas e a mesma identidade |
| Concurrency / ordering | Os exercícios são guardados na mesma gravação da conclusão |
| Data lifecycle | DAY-07, segundo caso de borda |
| Observability | N/A because: sem métrica nova |
| External-dependency failure | N/A because: não há serviço externo |
| State-transition integrity | DAY-02, DAY-06 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| DAY-01 | P1: Congelado | Execute | Verified (servidor publicado em 2026-12-07) |
| DAY-02 | P1: Congelado | Execute | Verified (servidor publicado em 2026-12-07) |
| DAY-03 | P1: Congelado | Execute | Verified (servidor publicado em 2026-12-07) |
| DAY-04 | P1: Congelado | Execute | Verified (servidor publicado em 2026-12-07) |
| DAY-05 | P1: Congelado | Execute | Verified (servidor publicado em 2026-12-07) |
| DAY-06 | P1: Congelado | Execute | Verified (servidor publicado em 2026-12-07) |
| DAY-07 | P1: Congelado | Execute | Verified (servidor publicado em 2026-12-07) |

**Coverage:** 7 total, 7 mapped to tasks, 0 unmapped

---

## Success Criteria

- [ ] Depois de editar um treino no site, nenhum dia concluído muda de exercícios
