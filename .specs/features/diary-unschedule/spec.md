# Remover agendamento no Diário (diary-unschedule) — Specification

## Problem Statement

O aluno que agendou um treino e decide não treinar naquele dia só consegue remover o agendamento dentro do detalhe do treino em Treinos, onde a ação fica escondida. O detalhe do dia do Diário (`diario/[date]`) mostra o treino agendado, mas não oferece remover. Esta feature acrescenta "Remover agendamento" nessa tela, só para treino agendado e não concluído, com confirmação e retorno claros, reaproveitando a regra e o hook de `training-adjustments` (AD-005).

## Goals

- [ ] Do detalhe do dia o aluno remove o agendamento de um treino não concluído, com confirmação, e o dia e o calendário refletem a mudança sem reabrir o app.
- [ ] Um treino concluído, com carga registrada ou pendente, nunca oferece a remoção; sem a regra de proteção do servidor ou sem as cargas confirmadas, o botão não aparece e a tela diz o motivo, em vez de esconder em silêncio.
- [ ] A ação é secundária e destrutiva: nunca compete com "Abrir treino".

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Apagar execuções já registradas | Pertence a outra feature; a regra do servidor continua recusando com 409. |
| Trocar a data de um agendamento | O aluno remove e agenda de novo; mover cargas é outra regra do backend. |
| Desagendar offline e sincronizar depois | Desagendar exige conexão, como agendar (UNSCH-09). |
| Remover a partir da grade do calendário | Já existe em Treinos; a grade fica só de leitura. |
| Mudar o backend | Usa o contrato de `training-adjustments` (`scheduled_dates`, 409 no `DELETE`). |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Onde fica o botão | Tela do dia, abaixo de "Abrir treino" | "Abrir treino" segue a ação principal; a destrutiva fica depois e separada | y |
| Quando o botão aparece | Só se o servidor tem a regra de proteção (algum treino de `cycle-trainings` traz `scheduled_dates` definido, mesmo vazio), nenhuma entrada da data tem `has_executions`, nenhuma carga é registrada, pendente ou ilegível, e o aparelho não concluiu a data | AD-005: sem `scheduled_dates` o `DELETE` de um backend antigo apagaria cargas em cascata. Revisão deliberada (decisão do responsável, relato no aparelho: dia agendado, sem cargas, sem botão e sem explicação): a data NÃO precisa constar em `scheduled_dates` | y |
| Data fora de `scheduled_dates` (ciclo encerrado, treino fora do ciclo ativo) | Com a regra do servidor presente, o botão aparece | O servidor novo recusa com 409 quando há cargas e o app já checou as cargas do dia e o aparelho; exigir a data na lista bloqueava casos seguros | y |
| Servidor sem a regra (nenhum treino com `scheduled_dates`) ou `cycle-trainings` falhou | Sem botão e o texto "Remover agendamento ainda não está disponível." em `textMuted` | Segurança não muda (AD-005); o aluno entende que não é erro dele | y |
| `cycle-trainings` ainda carregando | Nada na tela | Evita texto que some em instantes | y |
| Dia com registro | Linha discreta "Este treino já tem exercícios registrados. Não pode ser desagendado." em vez de esconder em silêncio | O aluno entende por que não há a ação, concluído ou não (DIARY-40) | y |
| Cargas `unknown` (cargas não carregaram) | Sem botão e o texto "Não foi possível confirmar as cargas do dia. Tente de novo mais tarde." em `textMuted` | Não se sabe se há carga registrada; o servidor ainda recusaria, mas o app não oferece no escuro | y |
| Estilo do botão | Variante `destructive` do `Button` (transparente, borda e texto `colors.danger`) | Ação destrutiva secundária, só tokens de tema | y |
| Mensagens de resultado | As de `REMOVE_MESSAGES` do hook existente | Consistência com Treinos; sem texto novo para erro | y |
| Offline | Botão desabilitado e texto "Remover precisa de internet." visível sem tocar | Melhor UX que descobrir depois do toque | y |
| Depois do sucesso | Permanece na tela com "Agendamento removido." e o dia vira "Nenhum treino agendado para este dia." | Não perde o contexto; o aluno pode voltar quando quiser | y |
| Texto da confirmação | "O treino {tipo} de {data por extenso} deixa de estar agendado. Você pode agendar de novo depois." | Nomeia o que será removido e tranquiliza | y |
| Mesma data em duas entradas de `scheduled_dates` (dois treinos ou ciclos) | O dia é `concluded` se QUALQUER entrada da data tiver `has_executions` verdadeiro, em qualquer posição | Conservador: nunca oferecer a remoção quando algum treino da data já tem execuções | y |
| Cópia do mês guardada no aparelho | Apagada em melhor esforço (`calendar:YYYY-MM`) depois do sucesso | Offline o calendário não pode mostrar o treino removido | n |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Remover o agendamento a partir do dia do Diário ⭐ MVP

**User Story**: Como aluno, quero remover o agendamento de um treino que não vou fazer, direto na tela do dia, para o diário e o calendário refletirem o que realmente vou treinar.

**Why P1**: O pedido do responsável; hoje a remoção só existe escondida em Treinos.

**Acceptance Criteria**:

1. The system SHALL decidir a remoção do dia por uma função pura que devolve `removable`, `concluded`, `loading`, `unconfirmed`, `unsupported` ou `unknown_loads`, a partir das linhas do dia, da origem (rede ou cópia guardada) das execuções do dia, do estado, dos dados e da origem de `cycle-trainings` e das datas concluídas no aparelho, nesta precedência: `concluded`, `loading`, `unconfirmed`, `unsupported`, `unknown_loads`, `removable`.  <!-- DUNS-01 -->
2. WHERE o dia está `ready`, algum treino de `cycle-trainings` traz `scheduled_dates` definido (mesmo vazio; a data NÃO precisa constar na lista), nenhuma entrada da data tem `has_executions`, nenhuma linha tem carga `registered`, `pending` ou `unknown`, o aparelho não tem exercício concluído da data, e `cycle-trainings` e as execuções do dia vieram da rede THEN the system SHALL exibir o botão "Remover agendamento" abaixo de "Abrir treino".  <!-- DUNS-02 -->
3. IF `cycle-trainings` carregou mas nenhum treino traz `scheduled_dates`, ou a consulta falhou THEN the system SHALL NOT exibir o botão e SHALL exibir "Remover agendamento ainda não está disponível." em `textMuted`; IF `cycle-trainings` ainda carrega THEN the system SHALL NOT exibir o botão nem texto.  <!-- DUNS-03 -->
4. IF a data tem `has_executions` verdadeiro em qualquer entrada, ou alguma linha tem carga `registered` ou `pending`, ou o aparelho tem exercício concluído da data THEN the system SHALL exibir "Este treino já tem exercícios registrados. Não pode ser desagendado." em `textMuted` e SHALL NOT exibir o botão.  <!-- DUNS-04 -->
5. The system SHALL desenhar o botão com a variante `destructive` do `Button` (fundo transparente, borda e texto `colors.danger`, mesmo tamanho e acessibilidade), e SHALL manter o padrão `primary` para os demais botões.  <!-- DUNS-05 -->
6. WHEN o aluno toca em "Remover agendamento" THEN the system SHALL exibir o alerta "Remover agendamento?" com o texto "O treino {tipo} de {data por extenso} deixa de estar agendado. Você pode agendar de novo depois." e os botões "Cancelar" (cancel) e "Remover" (destructive), nessa ordem, com `cancelable`.  <!-- DUNS-06 -->
7. WHEN o aluno cancela o alerta THEN the system SHALL NOT chamar a API.  <!-- DUNS-07 -->
8. WHEN o aluno confirma com conexão THEN the system SHALL chamar a remoção de `useUnscheduleTraining` uma única vez para a data.  <!-- DUNS-08 -->
9. WHILE a remoção está em andamento the system SHALL mostrar o botão em `loading` e SHALL ignorar toques repetidos.  <!-- DUNS-09 -->
10. WHILE não há conexão the system SHALL exibir o botão desabilitado e o texto "Remover precisa de internet." sem esperar o toque.  <!-- DUNS-10 -->
11. WHEN o servidor confirma a remoção THEN the system SHALL permanecer na tela, exibir "Agendamento removido." (papel `alert`, `colors.success`) e mostrar "Nenhum treino agendado para este dia.".  <!-- DUNS-11 -->
12. IF o servidor responde 409 THEN the system SHALL exibir "Este treino já tem cargas registradas e não pode ser desagendado.", recarregar o dia e `cycle-trainings`, e passar a exibir "Este treino já tem exercícios registrados. Não pode ser desagendado." sem o botão.  <!-- DUNS-12 -->
13. IF o servidor responde 404 THEN the system SHALL exibir "Este dia já não tem treino agendado." e recarregar o dia e `cycle-trainings`.  <!-- DUNS-13 -->
14. IF a chamada falha por rede, tempo esgotado ou 5xx THEN the system SHALL exibir "Não foi possível remover o agendamento. Tente de novo." (papel `alert`, `colors.danger`) e SHALL manter o botão.  <!-- DUNS-14 -->
15. WHEN o aluno inicia uma nova remoção THEN the system SHALL apagar a mensagem de resultado anterior.  <!-- DUNS-15 -->
16. WHEN a remoção é confirmada pelo servidor THEN the system SHALL recarregar o calendário do mês da data e apagar, em melhor esforço, a cópia guardada desse mês do usuário, sem tocar em outros meses.  <!-- DUNS-16 -->
17. WHEN o aluno volta ao calendário (ou reabre o mês) depois da remoção THEN the system SHALL mostrar a data sem a marca de treino agendado, isto é, a célula da data sem o ponto (`day-dot`) e com o rótulo de acessibilidade sem o nome do treino.  <!-- DUNS-17 -->
18. The system SHALL NOT incluir token, carga ou senha em logs, chaves de query, parâmetros de rota ou URLs (DIARY-26 continua valendo).  <!-- DUNS-18 -->
19. IF alguma linha do dia tem carga `unknown` e o dia não está `concluded`, `unconfirmed` nem `unsupported` THEN the system SHALL NOT exibir o botão e SHALL exibir "Não foi possível confirmar as cargas do dia. Tente de novo mais tarde." em `textMuted`.  <!-- DUNS-19 -->
20. IF `cycle-trainings`, o dia (`exercises/{date}`) ou as execuções do dia foram lidos da cópia guardada, ou as execuções falharam sem dado (sem prova de rede), (e o dia não está `concluded` nem `loading`) THEN the system SHALL NOT exibir o botão e SHALL exibir "Não foi possível confirmar agora. Tente de novo mais tarde." em `textMuted`; `concluded` continua valendo com cópia, pois uma conclusão é um fato estável. WHEN o estado é `unconfirmed` THEN the system SHALL oferecer "Tentar de novo", que recarrega o dia e `cycle-trainings`, com um só botão "Tentar de novo" na tela (o selo de cópia e o aviso de cargas usam o mesmo e também recarregam `cycle-trainings`).  <!-- DUNS-20 -->

**Independent Test**: Agendar um treino sem cargas, abrir o dia no Diário, tocar em "Remover agendamento", confirmar e ver "Agendamento removido." e "Nenhum treino agendado para este dia."; voltar ao calendário e ver a data sem a marca. Em um dia concluído ver só "Este treino já tem exercícios registrados. Não pode ser desagendado.".

---

## Edge Cases

- IF o dia está `none`, `error` ou `loading` THEN the system SHALL NOT exibir o botão nem o aviso de conclusão (DUNS-02).
- IF `cycle-trainings` ainda carrega THEN the system SHALL NOT exibir botão nem texto de remoção; IF falhou THEN the system SHALL tratar como servidor sem a regra (DUNS-03).
- IF não há nenhum ciclo ativo (lista vazia, nenhum treino com `scheduled_dates`) THEN the system SHALL tratar como servidor sem a regra, pois a regra não pode ser confirmada (DUNS-03).
- IF a data não consta em `scheduled_dates` e o servidor tem a regra THEN the system SHALL exibir o botão e deixar o 409 do servidor proteger as cargas (DUNS-02, DUNS-12).
- WHEN a mensagem de sucesso é exibida e o dia vira "Nenhum treino agendado" THEN the system SHALL manter a mensagem visível (DUNS-11); IF a recarga do dia falha e a tela passa a mostrar o erro THEN the system SHALL manter a mensagem de resultado visível junto do erro.
- IF o dia, as execuções ou `cycle-trainings` vêm da cópia guardada (`source` cache; a origem das execuções é a de `exercise-executions`, não a do dia, e uma falha das execuções sem cópia também não prova a rede, então nunca dá `removable`; o mesmo vale para `cycle-trainings` com dado antigo e recarga que falhou) THEN the system SHALL NOT oferecer a remoção e SHALL dizer que não foi possível confirmar, porque a cópia não prova o estado atual do servidor (DUNS-20, risco R2); IF uma conclusão aparece na cópia THEN the system SHALL mostrar o aviso de concluído (DUNS-04).

## Implicit-requirement dimensions (closure sweep)

| Dimension | Coverage |
| --------- | -------- |
| Input validation & bounds | N/A because a data vem da rota já validada (`DIARY-14`) e nunca é digitada |
| Failure / partial-failure states | DUNS-12 a DUNS-14; limpeza local em melhor esforço (DUNS-16) |
| Idempotency / retry / duplicate handling | DUNS-09 (toque duplo); remover de novo cai em DUNS-13 |
| Auth boundaries & rate limits | N/A because o backend deriva o aluno do token (sem `google_id`) |
| Concurrency / ordering | DUNS-12 (outro aparelho concluiu o dia); recarga do dia e dos ciclos |
| Data lifecycle / expiry | DUNS-16 (cópia do mês), DUNS-17 |
| Observability | DUNS-18; o app não tem telemetria |
| External-dependency failure | DUNS-10, DUNS-14 |
| State-transition integrity | DUNS-01 a DUNS-04 e DUNS-19 (agendado sem carga para removido; com carga nunca removido; sem prova, o motivo é dito) |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| DUNS-01 | P1: Remover no Diário | Specify | Verified |
| DUNS-02 | P1: Remover no Diário | Specify | Verified |
| DUNS-03 | P1: Remover no Diário | Specify | Verified |
| DUNS-04 | P1: Remover no Diário | Specify | Verified |
| DUNS-05 | P1: Remover no Diário | Specify | Verified |
| DUNS-06 | P1: Remover no Diário | Specify | Verified |
| DUNS-07 | P1: Remover no Diário | Specify | Verified |
| DUNS-08 | P1: Remover no Diário | Specify | Verified |
| DUNS-09 | P1: Remover no Diário | Specify | Verified |
| DUNS-10 | P1: Remover no Diário | Specify | Verified |
| DUNS-11 | P1: Remover no Diário | Specify | Verified |
| DUNS-12 | P1: Remover no Diário | Specify | Verified |
| DUNS-13 | P1: Remover no Diário | Specify | Verified |
| DUNS-14 | P1: Remover no Diário | Specify | Verified |
| DUNS-15 | P1: Remover no Diário | Specify | Verified |
| DUNS-16 | P1: Remover no Diário | Specify | Verified |
| DUNS-17 | P1: Remover no Diário | Specify | Verified |
| DUNS-18 | P1: Remover no Diário | Specify | Verified |
| DUNS-19 | P1: Remover no Diário | Specify | Verified |
| DUNS-20 | P1: Remover no Diário | Specify | Verified |
