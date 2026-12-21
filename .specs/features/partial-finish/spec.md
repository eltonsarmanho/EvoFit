# partial-finish Specification

**Status: aprovada em 2026-12-20.** Muda o app e o servidor (repositório privado, só com o aval do responsável para editar e para publicar). O protótipo visual fiel foi aprovado em 2026-12-20.

## Problem Statement

Hoje o treino só conclui quando o aluno marca todos os exercícios. Quem fica sem tempo não consegue encerrar, e o dia nunca conta como concluído. Além disso, ao marcar a última série de um exercício, o aluno precisa procurar o próximo exercício pendente. O responsável decidiu: treino parcialmente concluído é treino concluído, os exercícios que faltaram são guardados como não feitos, com um motivo opcional, e a tela leva ao próximo exercício pendente.

## Goals

- [ ] O aluno encerra o treino com exercícios pendentes em dois toques e uma confirmação, sem mudar o cartão do exercício
- [ ] O servidor guarda o que foi pulado em campos próprios, e nenhum relatório, progressão ou geração de plano conta um exercício pulado como feito
- [ ] Ao concluir um exercício, a tela vai ao próximo pendente, não ao seguinte da lista

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Botão "Pular" dentro do cartão | O responsável pediu para não mudar a estrutura do cartão |
| Rota nova de "encerrar treino" no servidor | O envio de um registro por exercício pela rota atual já é idempotente e funciona sem internet |
| Concluir depois um exercício pulado | Dia concluído é permanente (permanent-completion). O servidor continua aceitando a correção, mas o app não a oferece |
| Mostrar o motivo no site do professor | O site é outro projeto. O campo fica disponível no servidor |
| Aviso ao professor quando o motivo é "Dor" | Ideia para depois, exige canal de aviso que não existe |
| Redesenho dos relatórios | Só deixam de contar o pulado como feito |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Treino parcial é concluído | O dia vira concluído com exercícios pulados. Isto altera DIARY-40 ("concluído só com todos os exercícios") | Decisão do responsável em 2026-12-20 | y |
| Servidor com campos próprios | `status` e `skip_reason` na tabela de execuções, na rota atual de registro | Decisão do responsável. Evita registros com zero séries que os relatórios leriam como feitos | y |
| Exercício pulado nos relatórios hoje | Sem o campo, `sets_completed` 0 cai no número de séries planejado e na carga planejada (`reports.py`), então o pulado entraria no volume | Verificado no código do servidor em 2026-12-20 | y |
| Motivo opcional e guardado | Quatro motivos: Sem tempo, Aparelho ocupado, Dor, Outro. Zero ou um por exercício | Decisão do responsável e protótipo aprovado | y |
| Cartão do exercício intocado | O resumo é uma página depois do último cartão. O botão "Concluir exercício" continua | Decisão do responsável | y |
| Última série conclui o exercício | Marcar a última série conclui o exercício como o botão faz e passa ao próximo, sem aviso na tela | O aviso com "Desfazer" do protótipo foi removido a pedido em 2026-12-21, porque poluía a tela | y |
| Confirmação do treino passa ao resumo | "Concluir o treino?" aparece no botão do resumo e não mais no último cartão. A conclusão que fecharia o treino fica retida até a confirmação, como hoje | Está no protótipo aprovado | y |
| Motivo vira código | O app envia `no_time`, `equipment_busy`, `pain` ou `other`, e traduz para o texto | Confirmado em 2026-12-20. Códigos permitem contar nos relatórios sem texto livre | y |
| Motivo antes de encerrar | Fica só na memória da tela. Se o app fecha antes de confirmar, o motivo se perde e nada foi gravado | Confirmado em 2026-12-20. Evita guardar dado de saúde (dor) no aparelho antes da hora | y |
| Compartilhar treino parcial | O treino com pendências pode ser compartilhado. A arte conta só o que foi feito e não cita os pulados nem o motivo | Decisão do responsável em 2026-12-20. Altera SHARE-01 | y |
| Servidor antigo | Sem `can_skip` na resposta do dia, o botão "Encerrar treino com pendências" aparece desativado, com "Disponível depois da atualização do servidor." | O responsável pediu o botão em evidência. Um servidor antigo não guardaria o pulado e o contaria como feito | y |
| Geração de plano | O plano deixa de usar o pulado como ponto de carga. Contar pulados e motivos no contexto do plano fica como P2 | Confirmado em 2026-12-20 | y |
| Ordem de publicação | Primeiro o servidor, depois o app. Migração e publicação só com o aval explícito do responsável | Regra do CLAUDE.md sobre o servidor e o banco | y |

**Open questions:** none - all resolved or logged above. Todas confirmadas pelo responsável.

---

## User Stories

### P1: Encerrar o treino com pendências ⭐ MVP

**User Story**: As a aluno, I want encerrar o treino sem fazer todos os exercícios so that o dia conte como concluído quando eu fico sem tempo.

**Why P1**: É o pedido principal.

**Acceptance Criteria**:

1. The system SHALL mostrar o cartão "Resumo do treino" como a última página de `training/[date]`, depois do último cartão de exercício, sem alterar o cartão do exercício.  <!-- PART-01 -->
2. The system SHALL mostrar no resumo os números "Feitos" e "Pendentes", a lista dos exercícios feitos e a lista dos pendentes, cada pendente com "N de M séries marcadas" e o botão "Abrir".  <!-- PART-02 -->
3. WHEN o aluno toca em "Abrir" de um exercício pendente THEN the system SHALL levar a tela ao cartão desse exercício.  <!-- PART-03 -->
4. WHERE há exercício pendente the system SHALL mostrar em destaque (botão primário) "Encerrar treino com pendências" e a frase "Faltam N exercícios. Você ainda pode voltar e fazer."  <!-- PART-04 -->
5. WHEN o aluno toca em "Encerrar treino com pendências" THEN the system SHALL abrir a confirmação "Encerrar com N exercício(s) pendente(s)?" com os nomes que faltam, a frase de que o treino conta como concluído e não dá para desmarcar, e os botões "Voltar" e "Encerrar treino".  <!-- PART-05 -->
6. WHEN o aluno confirma THEN the system SHALL enfileirar um registro `status: skipped` para cada exercício pendente, pela fila de envio atual, e mostrar "Treino concluído" com a frase "N exercícios ficaram como não feitos."  <!-- PART-06 -->
7. WHEN o aluno toca em "Voltar" na confirmação THEN the system SHALL NOT gravar nem enfileirar nada.  <!-- PART-07 -->
8. WHERE nenhum exercício está pendente the system SHALL mostrar "Concluir treino" no resumo e, ao tocar, a confirmação atual "Concluir o treino?".  <!-- PART-08 -->
9. WHEN a conclusão de um exercício fecharia o treino (todos os outros feitos) THEN the system SHALL retê-la, sem gravar, até o aluno confirmar no resumo.  <!-- PART-09 -->
10. WHILE o treino está concluído the system SHALL NOT oferecer "Desmarcar exercício", e os cartões dos exercícios pulados SHALL mostrar o selo "Não feito" com o motivo, quando houver, sem o botão "Concluir exercício".  <!-- PART-10 -->
11. IF o envio de um registro pulado falha por falta de internet THEN the system SHALL manter o registro na fila e mostrar o treino como concluído "Pendente de envio" até o servidor confirmar.  <!-- PART-11 -->
12. The system SHALL dar no topo do resumo o retorno de fim de treino: "Treino completo! Você fez os N exercícios." sem pendentes, ou "Você chegou ao fim do treino. Fez X de N exercícios." com pendentes, e SHALL deixar o aluno escolher entre encerrar e voltar aos exercícios.  <!-- PART-12 -->

**Independent Test**: com 5 exercícios, concluir 3, abrir o resumo, encerrar e ver o dia concluído no Diário e no Início, com 2 exercícios "Não feito".

---

### P1: Servidor guarda o que foi pulado e não o conta como feito ⭐ MVP

**User Story**: As a professor e as ferramentas que leem os registros, I want que o pulado tenha campo próprio so that relatórios, progressão e planos não contem o que não aconteceu.

**Why P1**: Sem isto, o pulado entra no volume e na carga dos relatórios.

**Acceptance Criteria**:

1. The system SHALL guardar em cada registro de execução `status` (`done` ou `skipped`, padrão `done`) e `skip_reason` (vazio ou um de `no_time`, `equipment_busy`, `pain`, `other`).  <!-- SRV-01 -->
2. WHEN um registro chega sem `status` THEN the system SHALL gravá-lo como `done`, de modo que versões antigas do app e o site continuam funcionando.  <!-- SRV-02 -->
3. WHEN um registro chega com `status: skipped` THEN the system SHALL gravar `sets_completed` 0 e `actual_weight` vazio, mesmo que outros valores venham no corpo.  <!-- SRV-03 -->
4. IF `skip_reason` vem com `status: done` ou com um código desconhecido THEN the system SHALL recusar com 422.  <!-- SRV-04 -->
5. WHEN todos os exercícios do treino passam a ter registro, feito ou pulado, THEN the system SHALL gravar a conclusão do dia, como hoje.  <!-- SRV-05 -->
6. WHEN o mesmo registro pulado é enviado de novo THEN the system SHALL atualizá-lo sem criar outro (chave `schedule_id` e `exercise_id`).  <!-- SRV-06 -->
7. The system SHALL devolver `status` e `skip_reason` em cada registro de `exercise-executions` e em `recorded` de `exercises/{date}`, e `can_skip: true` na resposta do dia.  <!-- SRV-07 -->
8. WHEN a migração roda THEN the system SHALL marcar todos os registros existentes como `done` sem mudar nenhum outro dado.  <!-- SRV-08 -->
9. The system SHALL NOT contar um registro `skipped` como exercício realizado, nas séries, no volume, no histórico de carga e na frequência dos relatórios, e SHALL listá-lo como não feito, com o motivo.  <!-- SRV-09 -->
10. The system SHALL NOT incluir um registro `skipped` na série de progressão dos ciclos nem usar a carga dele como `last_session_weight`.  <!-- SRV-10 -->
11. The system SHALL NOT usar um registro `skipped` como ponto de carga na geração de plano.  <!-- SRV-11 -->

**Independent Test**: registrar um exercício pulado, gerar o relatório do dia e ver 0 série e 0 de volume para ele, a progressão sem ponto novo e a "última sessão" do exercício igual à anterior.

---

### P1: Ir ao próximo exercício pendente ⭐ MVP

**User Story**: As a aluno, I want que a tela vá ao próximo exercício pendente quando eu termino um so that eu não procure o que falta.

**Why P1**: É o segundo pedido.

**Acceptance Criteria**:

1. WHEN o aluno marca a última série ainda desmarcada de um exercício não concluído THEN the system SHALL concluir o exercício como o botão "Concluir exercício" faz.  <!-- NEXT-01 -->
2. WHEN um exercício é concluído, pela série ou pelo botão, THEN the system SHALL levar a tela ao próximo pendente a partir do atual, voltando ao início da lista se preciso e pulando os concluídos.  <!-- NEXT-02 -->
3. IF não há mais exercício pendente THEN the system SHALL levar a tela ao resumo do treino.  <!-- NEXT-03 -->
4. WHEN a tela muda por conclusão THEN the system SHALL NOT mostrar aviso nem botão na tela, e SHALL anunciar ao leitor de tela "Próximo: <exercício ou resumo do treino>."  <!-- NEXT-04 -->
5. WHEN o aluno volta ao cartão concluído e toca em "Desmarcar exercício" THEN the system SHALL desfazer a conclusão e manter a tela nesse cartão.  <!-- NEXT-05 -->
6. WHERE "reduzir movimento" está ligado the system SHALL trocar de cartão sem animação.  <!-- NEXT-06 -->
7. WHEN o aluno marca uma série de um exercício já concluído THEN the system SHALL NOT mudar de cartão.  <!-- NEXT-07 -->
8. WHEN o aluno marca a última série THEN the system SHALL esperar 0,45 segundo antes de mudar de cartão, para a marca ser vista.  <!-- NEXT-08 -->
9. IF o aluno muda de cartão com a mão durante a espera THEN the system SHALL NOT fazer a mudança automática.  <!-- NEXT-09 -->

**Independent Test**: marcar as séries do exercício 1 de 5, com o 2 já concluído, e ver a tela no exercício 3.

---

### P2: Motivo opcional de pular

**User Story**: As a aluno, I want dizer por que pulei um exercício so that o professor entenda o treino.

**Why P2**: Pedido do responsável, mas o encerramento funciona sem ele.

**Acceptance Criteria**:

1. WHERE um exercício está pendente the system SHALL mostrar no resumo os motivos "Sem tempo", "Aparelho ocupado", "Dor" e "Outro", marcáveis e desmarcáveis por toque, no máximo um.  <!-- SKIP-01 -->
2. The system SHALL permitir encerrar o treino sem escolher nenhum motivo.  <!-- SKIP-02 -->
3. WHEN o aluno confirma o encerramento THEN the system SHALL enviar o motivo escolhido como `skip_reason` do registro daquele exercício.  <!-- SKIP-03 -->
4. The system SHALL NOT gravar o motivo em disco, em log, em parâmetro de rota nem em chave de cache antes da confirmação.  <!-- SKIP-04 -->
5. The system SHALL mostrar cada motivo com texto e marca "✓" quando escolhido, nunca só por cor, e com área de toque de pelo menos `minTouch`.  <!-- SKIP-05 -->

**Independent Test**: escolher "Dor" para um pendente, encerrar e ver "Não feito · Dor" no Diário.

---

### P1: O app lê o pulado em todas as telas

**User Story**: As a aluno, I want ver o dia concluído e os pulados como "Não feito" so that o histórico diga a verdade.

**Why P1**: Sem isto, o dia parcial apareceria como incompleto ou o pulado como carga registrada.

**Acceptance Criteria**:

1. The system SHALL tratar uma data como concluída quando o servidor informa `completed`, com ou sem exercícios pulados (altera DIARY-40).  <!-- SHOW-01 -->
2. WHILE há registros da data aguardando envio, the system SHALL contar um registro pulado como exercício com registro ao decidir se a data está concluída no aparelho.  <!-- SHOW-02 -->
3. WHERE um exercício do dia do Diário está `skipped` the system SHALL mostrar "Não feito" com o motivo em texto, sem carga e sem séries.  <!-- SHOW-03 -->
4. The system SHALL NOT incluir um registro `skipped` na Progressão nem na carga "Anterior" do cartão.  <!-- SHOW-04 -->
5. WHERE o dia concluído tem exercício pulado the system SHALL oferecer "Compartilhar treino", com a arte contando só os exercícios feitos (quantidade, grupos musculares, séries e cargas que subiram), sem citar os pulados nem o motivo.  <!-- SHOW-05 -->
6. IF a resposta do dia não traz `can_skip` THEN the system SHALL mostrar "Encerrar treino com pendências" desativado, com a frase "Disponível depois da atualização do servidor."  <!-- SHOW-06 -->
7. WHEN o dia concluído é aberto de novo THEN the system SHALL mostrar o resumo com a frase "N exercícios ficaram como não feitos." e o botão "Revisar exercícios".  <!-- SHOW-07 -->
8. IF todos os exercícios do dia concluído foram pulados THEN the system SHALL NOT oferecer "Compartilhar treino".  <!-- SHOW-08 -->

**Independent Test**: encerrar um treino com pendentes e abrir o Início, o Diário e a Progressão.

---

### P2: Geração de plano ciente dos pulados

**User Story**: As a professor, I want que o plano gerado saiba o que o aluno costuma pular so that o treino seguinte seja realista.

**Why P2**: Melhora o plano, mas o P1 já impede a distorção.

**Acceptance Criteria**:

1. WHERE o plano é gerado para um aluno com registros `skipped` the system SHALL incluir no contexto, por exercício, quantas vezes foi pulado e os motivos mais frequentes.  <!-- SRV-12 -->
2. IF o aluno não tem registro `skipped` THEN the system SHALL gerar o contexto sem esses campos, igual a hoje.  <!-- SRV-13 -->

**Independent Test**: gerar o contexto do plano de um aluno com 2 pulados "Dor" e ver os 2 no contexto.

---

## Edge Cases

- IF o treino tem um exercício só e ele fica pendente THEN the system SHALL permitir encerrar com 1 pendente, como "Encerrar com 1 exercício pendente?".
- IF todos os exercícios são pulados THEN the system SHALL permitir encerrar, e o dia conta como concluído, com "0 de N feitos".
- IF dois aparelhos do mesmo aluno encerram o mesmo dia THEN the system SHALL manter o primeiro registro de cada exercício e aceitar o outro como atualização, pela chave única.
- IF o aluno tem o treino livre THEN the system SHALL NOT mostrar o resumo de pendentes, porque o Treino Livre tem um registro só.

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| PART-01 | P1: Encerrar com pendências | T23 | Verified |
| PART-02 | P1: Encerrar com pendências | T17, T21 | Verified |
| PART-03 | P1: Encerrar com pendências | T21, T23 | Verified |
| PART-04 | P1: Encerrar com pendências | T21 | Verified |
| PART-05 | P1: Encerrar com pendências | T21 | Verified |
| PART-06 | P1: Encerrar com pendências | T16, T23 | Verified |
| PART-07 | P1: Encerrar com pendências | T16, T21 | Verified |
| PART-08 | P1: Encerrar com pendências | T21 | Verified |
| PART-09 | P1: Encerrar com pendências | T16, T20 | Verified |
| PART-10 | P1: Encerrar com pendências | T15, T18, T19, T20 | Verified |
| PART-11 | P1: Encerrar com pendências | T13, T14, T16, T23 | Verified |
| PART-12 | P1: Encerrar com pendências | T21 | Verified |
| SRV-01 | P1: Servidor guarda o pulado | T1, T3 | Verified |
| SRV-02 | P1: Servidor guarda o pulado | T4 | Verified |
| SRV-03 | P1: Servidor guarda o pulado | T4 | Verified |
| SRV-04 | P1: Servidor guarda o pulado | T3 | Verified |
| SRV-05 | P1: Servidor guarda o pulado | T4 | Verified |
| SRV-06 | P1: Servidor guarda o pulado | T4 | Verified |
| SRV-07 | P1: Servidor guarda o pulado | T5 | Verified |
| SRV-08 | P1: Servidor guarda o pulado | T2 | Verified |
| SRV-09 | P1: Servidor guarda o pulado | T6 | Verified |
| SRV-10 | P1: Servidor guarda o pulado | T5, T7 | Verified |
| SRV-11 | P1: Servidor guarda o pulado | T8 | Verified |
| NEXT-01 | P1: Próximo pendente | T20 | Verified |
| NEXT-02 | P1: Próximo pendente | T12, T23 | Verified |
| NEXT-03 | P1: Próximo pendente | T12, T23 | Verified |
| NEXT-04 | P1: Próximo pendente | T22, T23 | Verified |
| NEXT-05 | P1: Próximo pendente | T23 | Verified |
| NEXT-06 | P1: Próximo pendente | T23 | Verified |
| NEXT-07 | P1: Próximo pendente | T20 | Verified |
| NEXT-08 | P1: Próximo pendente | T23 | Verified |
| NEXT-09 | P1: Próximo pendente | T23 | Verified |
| SKIP-01 | P2: Motivo opcional | T11, T21 | Verified |
| SKIP-02 | P2: Motivo opcional | T16, T21 | Verified |
| SKIP-03 | P2: Motivo opcional | T11 | Verified |
| SKIP-04 | P2: Motivo opcional | T16 | Verified |
| SKIP-05 | P2: Motivo opcional | T21 | Verified |
| SHOW-01 | P1: O app lê o pulado | T24, T27 | Verified |
| SHOW-02 | P1: O app lê o pulado | T15, T24 | Verified |
| SHOW-03 | P1: O app lê o pulado | T24 | Verified |
| SHOW-04 | P1: O app lê o pulado | T25 | Verified |
| SHOW-05 | P1: O app lê o pulado | T26 | Verified |
| SHOW-06 | P1: O app lê o pulado | T10, T17, T21 | Verified |
| SHOW-07 | P1: O app lê o pulado | T23 | Verified |
| SHOW-08 | P1: O app lê o pulado | T26 | Verified |
| SRV-12 | P2: Plano ciente dos pulados | T9 | Verified |
| SRV-13 | P2: Plano ciente dos pulados | T9 | Verified |

**Coverage:** 47 total, 47 mapped to tasks, 0 unmapped

---

## Success Criteria

- [ ] Um treino com exercícios pulados conclui o dia no servidor, no Diário e no Início
- [ ] Nenhum relatório, progressão ou plano conta o exercício pulado como feito
- [ ] Marcar a última série leva ao próximo pendente em um toque
