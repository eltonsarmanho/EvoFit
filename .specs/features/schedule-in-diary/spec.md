# schedule-in-diary Specification

**Status: aprovada em 2026-12-10.** Muda o app e o servidor (repositório privado, campo novo e opcional em `cycle-trainings`). Substitui TRAIN-53, TRAIN-55, TRAIN-58 a TRAIN-63 e o agendamento de UNSCH-03 a UNSCH-14 na aba Treinos. A regra de um treino por data (ONE-*), a remoção (DUNS-*) e o "Abrir treino" do Diário continuam como estão.

## Problem Statement

O aluno agenda na aba Treinos, escolhendo o treino e depois a data. O Diário é o lugar onde ele pensa em datas, e o dia vazio só diz "Nenhum treino agendado para este dia.". A aba Treinos mistura mostrar o treino com agendar.

## Goals

- [ ] Treinos só mostra a estrutura de cada treino: nome, grupo muscular, séries e repetições
- [ ] No Diário o aluno escolhe a data, escolhe o treino e agenda, ou remove o agendamento
- [ ] "Abrir treino" no Diário continua igual

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Agendar sem internet | O servidor valida o ciclo e a data (TRAIN-60). Nunca entra na fila |
| Agendar datas passadas | Hoje o app só oferece de hoje em diante. Muda só se o responsável pedir |
| Remover agendamento com registros | Regra do servidor (AD-005, DUNS-*) |
| Mostrar o treino por data de ciclo encerrado | `cycle-trainings` só traz ciclos ativos |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Estrutura do treino | Lista de exercícios com nome, grupo muscular (`category`), séries e repetições, na tela de detalhe de Treinos | Pedido do responsável em 2026-12-10 | y |
| Origem da estrutura | O servidor passa a mandar `exercises` em cada treino de `cycle-trainings`: `exercise_name`, `category`, `planned_sets`, `planned_reps`, na ordem do treino. Campo opcional: um servidor antigo continua válido e a tela diz "Disponível depois da atualização do servidor." | Hoje só `exercises/{data}` traz os exercícios, e só de um treino já agendado. Publicar exige a autorização do responsável | y |
| Treino Livre na estrutura | Mostra "Você escolhe as atividades" (FREE_HINT), sem lista | Não tem exercícios fixos | y |
| Cartão "Agendado para hoje" em Treinos | Some. Todo cartão abre a estrutura. Abrir o treino de hoje fica no Início e no Diário | "Somente ver a estrutura do treino" | y |
| Dia sem treino, de hoje em diante e dentro de algum ciclo ativo | O Diário oferece "Agendar treino" com a lista de treinos desses ciclos (incluindo "Treino Livre"), escolha de um treino e o botão "Agendar" | Pedido do responsável | y |
| Dia sem treino no passado, ou de hoje em diante fora de qualquer ciclo ativo | No passado, o texto atual, sem agendar. Fora do ciclo: "Nenhum ciclo ativo neste dia." | O servidor recusa fora do ciclo (400) | y |
| Dois ciclos cobrem o dia | A lista agrupa os treinos pelo nome do ciclo | O pedido de agendamento leva `cycle_id` | y |
| Depois de agendar | O dia recarrega, mostra o treino com "Abrir treino" e "Remover agendamento", e a mensagem "Treino agendado." | Mantém o fluxo e o texto de hoje | y |
| Treino escolhido que já tem registro em outra data | Não importa: o mesmo treino pode ser agendado em várias datas, como hoje | Comportamento atual | y |
| Dia já agendado | Continua como está: treino, cargas, "Abrir treino", "Remover agendamento" quando permitido | Pedido do responsável ("mantenha do jeito que está hoje") | y |
| Escolha do treino | Lista de seleção única (radiogroup) com nome e nível, alvo mínimo `minTouch`, sem cor como único sinal | [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/pickers) e [Material 3](https://m3.material.io/components/lists/overview) | y |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Treinos só mostra a estrutura ⭐ MVP

**User Story**: As a aluno, I want ver o que cada treino tem so that eu saiba o que vem antes de agendar.

**Acceptance Criteria**:

1. The system SHALL NOT exibir, na aba Treinos e no detalhe de um treino, o seletor de dias, o botão "Agendar", "Executar agora", a lista de datas agendadas, "Ver agendamentos" nem "Agendado para hoje".  <!-- SCHD-01 -->
2. WHEN o aluno toca num treino da aba Treinos THEN the system SHALL abrir o detalhe com o nível, a frequência, o ciclo e a lista de exercícios.  <!-- SCHD-02 -->
3. WHERE o servidor informa os exercícios THEN the system SHALL exibir, por exercício, o nome, o grupo muscular, "N séries" e "N repetições" (ou o valor da pirâmide, como "10-12-15 repetições"), na ordem do treino.  <!-- SCHD-03 -->
4. IF o servidor não informa os exercícios THEN the system SHALL exibir "Disponível depois da atualização do servidor." no lugar da lista.  <!-- SCHD-04 -->
5. IF um exercício não tem séries, repetições ou grupo THEN the system SHALL omitir só esse dado, sem "null" nem "—" solto.  <!-- SCHD-05 -->
6. WHERE o treino é o Treino Livre THEN the system SHALL exibir "Você escolhe as atividades" em vez da lista.  <!-- SCHD-06 -->

**Independent Test**: abrir Treinos, tocar num treino e ver os exercícios sem nenhum controle de agendamento.

### P1: Agendar e desagendar no Diário ⭐ MVP

**User Story**: As a aluno, I want escolher o dia e o treino no Diário so that eu agende no lugar onde vejo meu calendário.

**Acceptance Criteria**:

1. WHEN o dia aberto no Diário é hoje ou futuro, não tem treino e está dentro de um ciclo ativo THEN the system SHALL exibir "Agendar treino" com os treinos desse ciclo, um para escolher, e o botão "Agendar".  <!-- SCHD-10 -->
2. WHILE nenhum treino está escolhido THEN the system SHALL manter "Agendar" desabilitado.  <!-- SCHD-11 -->
3. WHEN o aluno toca em "Agendar" THEN the system SHALL pedir o agendamento do treino escolhido para o dia e SHALL ignorar novos toques até a resposta (TRAIN-58, TRAIN-63).  <!-- SCHD-12 -->
4. WHEN o servidor confirma THEN the system SHALL exibir "Treino agendado.", recarregar o dia e o mês e exibir o treino com "Abrir treino".  <!-- SCHD-13 -->
5. IF falta internet THEN the system SHALL exibir "Agendar precisa de internet." e desabilitar "Agendar".  <!-- SCHD-14 -->
6. IF o servidor recusa por data ocupada (409) ou treino indisponível (400) THEN the system SHALL exibir a mensagem de TRAIN-59 ou TRAIN-61, SHALL recarregar o dia e SHALL manter o treino escolhido.  <!-- SCHD-15 -->
7. IF o servidor falha de outro modo THEN the system SHALL exibir "Não foi possível agendar o treino. Tente de novo." e manter a escolha.  <!-- SCHD-16 -->
8. WHERE o dia é passado THEN the system SHALL NOT oferecer o agendamento e SHALL exibir "Nenhum treino agendado para este dia.". WHERE o dia é hoje ou futuro e nenhum ciclo ativo o cobre THEN the system SHALL exibir "Nenhum ciclo ativo neste dia." sem o agendamento.  <!-- SCHD-17 -->
9. WHERE o dia tem um treino THEN the system SHALL manter o dia como está hoje: o treino, as cargas, "Abrir treino" e "Remover agendamento" quando DUNS-* permitir.  <!-- SCHD-18 -->
10. WHILE a lista de ciclos vem da cópia guardada THEN the system SHALL exibir o agendamento com o rótulo de dados antigos e "Agendar" só depois de a lista ser lida da rede.  <!-- SCHD-19 -->
11. The system SHALL dar a cada treino da lista o rótulo "<nome>, nível <n>" (Treino Livre sem nível) com o estado escolhido, e SHALL NOT mostrar a escolha só pela cor.  <!-- SCHD-20 -->

**Independent Test**: abrir no Diário um dia futuro livre, escolher um treino, tocar em "Agendar", ver "Treino agendado." e "Abrir treino", depois "Remover agendamento".

---

## Edge Cases

- WHEN o aluno troca de dia no Diário THEN the system SHALL limpar a escolha e as mensagens do dia anterior.
- WHEN a data de hoje muda com o app aberto THEN the system SHALL recalcular o que é "passado" ao voltar ao primeiro plano.
- IF outro aluno entra antes da resposta THEN the system SHALL descartar o resultado (como em TRAIN-63).
- IF a lista de ciclos nunca foi lida THEN the system SHALL exibir "Não foi possível carregar os treinos para agendar." com "Tentar de novo".
- WHEN há um só treino no ciclo THEN the system SHALL listá-lo sem escolhê-lo de antemão.
- WHEN o ciclo não tem treinos THEN the system SHALL exibir "Nenhum treino neste ciclo. Fale com seu treinador.".

---

## Implicit-requirement dimensions (closure sweep)

| Dimension | Resolução |
| --------- | --------- |
| Input validation & bounds | SCHD-10, SCHD-17: só datas de hoje até o fim do ciclo |
| Failure / partial-failure states | SCHD-14, SCHD-15, SCHD-16 |
| Idempotency / retry | SCHD-12 ignora toques durante o envio. O servidor recusa a data ocupada |
| Auth boundaries | N/A because: mesmas rotas e mesma sessão do aluno |
| Concurrency / ordering | SCHD-12 e a regra "outro aluno entra" |
| Data lifecycle | SCHD-13 recarrega o dia, o mês e `cycle-trainings` |
| Observability | N/A because: o app não tem coleta de métricas |
| External-dependency failure | SCHD-14 a SCHD-16 |
| State-transition integrity | SCHD-13, SCHD-18 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| SCHD-01 | P1: Treinos só mostra | Specify | Implemented |
| SCHD-02 | P1: Treinos só mostra | Specify | Implemented |
| SCHD-03 | P1: Treinos só mostra | Specify | Implemented |
| SCHD-04 | P1: Treinos só mostra | Specify | Implemented |
| SCHD-05 | P1: Treinos só mostra | Specify | Implemented |
| SCHD-06 | P1: Treinos só mostra | Specify | Implemented |
| SCHD-10 | P1: Agendar no Diário | Specify | Implemented |
| SCHD-11 | P1: Agendar no Diário | Specify | Implemented |
| SCHD-12 | P1: Agendar no Diário | Specify | Implemented |
| SCHD-13 | P1: Agendar no Diário | Specify | Implemented |
| SCHD-14 | P1: Agendar no Diário | Specify | Implemented |
| SCHD-15 | P1: Agendar no Diário | Specify | Implemented |
| SCHD-16 | P1: Agendar no Diário | Specify | Implemented |
| SCHD-17 | P1: Agendar no Diário | Specify | Implemented |
| SCHD-18 | P1: Agendar no Diário | Specify | Implemented |
| SCHD-19 | P1: Agendar no Diário | Specify | Implemented |
| SCHD-20 | P1: Agendar no Diário | Specify | Implemented |

**Coverage:** 17 total

---

## Success Criteria

- [ ] A aba Treinos não tem nenhum controle de agendamento
- [ ] O aluno agenda e desagenda um dia só pelo Diário
- [ ] O servidor antigo continua funcionando, sem a lista de exercícios
