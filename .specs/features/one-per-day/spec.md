# one-per-day Specification

**Status: aprovada em 2026-12-08** (visual e regra no servidor escolhidos pelo responsável). Substitui a troca de treino de uma data e a mensagem de TRAIN-60.

## Problem Statement

Agendar um segundo treino numa data apagava o primeiro, sem nenhum aviso.

## Goals

- [ ] Nenhum agendamento é substituído sem o aluno remover o anterior
- [ ] O aluno vê quais datas já têm treino antes de agendar

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Trocar o treino numa só ação | Pedido do responsável: remover à mão |
| Mudar a tela do site | O site já mostra a recusa do servidor e já tem como remover |
| Marcar datas ocupadas por ciclos encerrados | O app só recebe os ciclos ativos, e o servidor recusa mesmo assim |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Onde vale a regra | No servidor, e o app a reflete | AD-005 | y |
| Mesmo treino de novo na data | Não é erro no servidor. O app mostra que já está agendado | Nada se perde | y |
| Data ocupada | Continua tocável e explica o motivo | Um controle desligado não explica nada | y |
| Chegar ao agendamento de hoje | Link "Ver agendamentos" só no cartão de hoje | Resposta do responsável | y |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Um treino por dia ⭐ MVP

**User Story**: As a aluno, I want ver que a data já tem treino so that eu não perca o agendamento anterior.

**Acceptance Criteria**:

1. IF a data já tem outro treino THEN the system SHALL recusar o agendamento no servidor com 409 e SHALL NOT alterar o agendado.  <!-- ONE-01 -->
2. WHERE uma data oferecida já tem treino the system SHALL marcá-la com o nome do treino em texto e dizer "ocupado" ao leitor de tela, e SHALL escrever "livre" nas outras.  <!-- ONE-02 -->
3. WHEN o aluno escolhe uma data ocupada por outro treino THEN the system SHALL exibir "Já há um treino em dd/mm: <nome>.", "Para agendar aqui, remova antes esse agendamento." e "Ver <nome>", que abre esse treino, e SHALL desligar "Agendar".  <!-- ONE-03 -->
4. IF esse outro treino já tem registros THEN the system SHALL dizer "Ele já tem registros e não pode ser removido." sem o botão "Ver <nome>".  <!-- ONE-04 -->
5. WHEN o aluno escolhe uma data em que o próprio treino já está agendado THEN the system SHALL exibir "Este treino já está agendado em dd/mm." e desligar "Agendar".  <!-- ONE-05 -->
6. IF o servidor responde 409 THEN the system SHALL recarregar os agendamentos e exibir o aviso de ONE-03, ou "Já há um treino nesta data. Veja o dia no Diário." quando a recarga não marca a data.  <!-- ONE-06 -->
7. WHERE o cartão é o do treino agendado para hoje the system SHALL oferecer "Ver agendamentos", que abre o detalhe, e o toque no restante do cartão SHALL continuar abrindo o treino.  <!-- ONE-07 -->

**Independent Test**: agendar o Treino A em 09/12, abrir o Treino B e ver 09/12 marcada com "Treino A" e "Agendar" desligado.

---

## Edge Cases

- WHEN o agendamento da data é removido THEN the system SHALL mostrar a data como livre.

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | N/A because: as datas continuam as mesmas 14 oferecidas |
| Failure / partial-failure states | ONE-06 |
| Idempotency / retry | ONE-05 e a repetição do mesmo treino no servidor |
| Auth boundaries | N/A because: mesma rota e mesma identidade |
| Concurrency / ordering | ONE-01: a regra é do servidor |
| Data lifecycle | Caso de borda |
| Observability | N/A because: sem métrica nova |
| External-dependency failure | N/A because: não há serviço externo |
| State-transition integrity | ONE-01 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| ONE-01 | P1: Um por dia | Execute | Verificado |
| ONE-02 | P1: Um por dia | Execute | Verificado |
| ONE-03 | P1: Um por dia | Execute | Verificado |
| ONE-04 | P1: Um por dia | Execute | Verificado |
| ONE-05 | P1: Um por dia | Execute | Verificado |
| ONE-06 | P1: Um por dia | Execute | Verificado |
| ONE-07 | P1: Um por dia | Execute | Verificado |

**Coverage:** 7 total, tarefas implícitas, uma por commit

---

## Success Criteria

- [ ] Nenhum agendamento some sem o aluno pedir
