# session-load Specification

**Status: aprovada em 2026-12-07.** Muda o app e o servidor (repositório privado). Substitui o pré-preenchimento de TRAIN-06.

## Problem Statement

O campo de carga vinha com o peso do professor como se fosse do aluno, e a "Última sessão" sumia depois do registro do dia.

## Goals

- [ ] O card só mostra pesos que o próprio aluno levantou

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Mudar o diário do site | O pedido é sobre o card do app |
| Comparar com outro treino do mesmo ciclo | O histórico continua por ciclo e por treino, como hoje |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Primeira vez de um exercício | Campo vazio | Resposta do responsável em 2026-12-07 | y |
| Última sessão | A mais recente do mesmo ciclo e do mesmo treino, antes da data | Regra que o servidor já usa | y |
| Servidor sem o registro do dia | O app pré-preenche como antes | Não há como distinguir o peso do professor | y |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Pesos do próprio aluno ⭐ MVP

**User Story**: As a aluno, I want ver o que levantei na última vez so that eu saiba de onde partir.

**Acceptance Criteria**:

1. WHERE existe peso numa sessão anterior do mesmo ciclo the system SHALL exibir "Última sessão" com o peso e a data, mesmo depois do registro do dia.  <!-- LOAD-01 -->
2. IF não existe peso no ciclo atual THEN the system SHALL NOT exibir "Última sessão", mantendo guardados os registros dos ciclos anteriores.  <!-- LOAD-02 -->
3. WHEN o card é montado THEN the system SHALL preencher a carga com o registro do dia ou, sem ele, com a última sessão, e SHALL deixá-la vazia sem nenhum dos dois.  <!-- LOAD-03 -->

**Independent Test**: abrir um exercício num ciclo novo e ver o campo vazio e sem "Última sessão".

---

## Edge Cases

- IF o registro do dia é sem carga THEN the system SHALL deixar o campo vazio, sem usar a última sessão.

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | Caso de borda |
| Failure / partial-failure states | N/A because: usa a leitura do treino que já existe |
| Idempotency / retry | N/A because: somente leitura |
| Auth boundaries | N/A because: mesma rota e mesma identidade |
| Concurrency / ordering | N/A because: somente leitura |
| Data lifecycle | LOAD-02 |
| Observability | N/A because: sem métrica nova |
| External-dependency failure | N/A because: não há serviço externo |
| State-transition integrity | LOAD-01 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| LOAD-01 | P1: Pesos | Execute | Implementado |
| LOAD-02 | P1: Pesos | Execute | Implementado |
| LOAD-03 | P1: Pesos | Execute | Implementado |

**Coverage:** 3 total, tarefas implícitas, uma por commit

---

## Success Criteria

- [ ] Nenhum campo de carga mostra um peso que o aluno nunca levantou
