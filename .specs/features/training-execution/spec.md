# Execução de Treino (training-execution) — Specification

## Problem Statement

O aluno treina na academia, onde o sinal é ruim, e hoje só tem a web para registrar cargas. O app precisa mostrar o treino do dia, deixar o aluno registrar a carga de cada série e marcar as séries concluídas com poucos toques, e não perder nada se a conexão cair ou o app for fechado. Os registros são enviados ao backend quando houver rede, e a tela diz com honestidade o que já está no servidor e o que ainda está só no aparelho. Fora da academia, o aluno também precisa ver os treinos do ciclo ativo e agendar um treino para um dia.

O backend não muda. O app usa as rotas de `diary` já existentes; o envio é um upsert idempotente por `(schedule_id, exercise_id)`, o que torna a fila offline segura.

## Contrato do backend usado (verificado no repositório privado, `Doc/MOBILE/API_MAPPING.md`)

| Chamada | Corpo / parâmetros | Respostas relevantes |
| ------- | ------------------ | -------------------- |
| `GET /diary/exercises/{YYYY-MM-DD}` | — | 200 `{schedule_id, training_type, training_level, date, exercises:[{id, template_exercise_id, exercise_name, category, details, weight, last_session_weight, last_session_date, planned_sets, planned_reps, urls, order, is_alongamento, is_aquecimento, is_custom}]}`; 404 "Nenhum treino agendado para esta data"; 400 data inválida |
| `POST /diary/exercise-executions` | `{schedule_id, exercise_id, actual_weight, sets_completed, reps_completed, notes}` | 200 upsert por `(schedule_id, exercise_id)`; 404 agendamento ou exercício inexistente; 400 exercício fora do template do agendamento. `executed_at` é do servidor; no update, campos `null` não alteram |
| `GET /diary/calendar/cycle-trainings` | — | 200 lista de `{cycle_id, cycle_name, description, start_date, end_date, trainings:[{cycle_template_id, template_id, name, level, frequency, exercise_count, scheduled_count}]}`; só ciclos ativos que ainda não terminaram |
| `GET /diary/calendar/available-trainings?date=` | — | 200 `{date, templates:[{template_id, name, level, cycle_id, cycle_name, order, frequency}], scheduled_template_id, scheduled_cycle_id, scheduled_training, scheduled_has_executions}` |
| `POST /diary/calendar/schedule` | `{training_date, template_id, cycle_id}` | 200 `{message, schedule_id, template_id, template_name, training_date, cycle_id, cycle_name}`; 409 o dia já tem execuções com outro template ou ciclo; 400 template fora de ciclo ativo ou data fora do ciclo; 404 template inexistente |

`weight` já vem resolvido pelo backend (execução da sessão, depois última execução do mesmo template e ciclo, depois `default_weight`); o app nunca o recalcula. Cargas são strings: valor único `"40"`, pirâmide `"10-20-30kg"` (convenção da web, `frontend/app/diary/page.tsx`), vazio `""` é peso corporal. Não há linhas por série no backend: marcação de série e timer de descanso são estado local.

## Goals

- [ ] O aluno executa o treino do dia na tela `training/[date]`: um exercício por vez, carga por série, série marcada, progresso do treino.
- [ ] Nenhuma alteração feita durante o treino se perde se o app fechar ou a conexão cair: tudo vai primeiro para o SQLite e é reenviado até o servidor confirmar.
- [ ] A tela nunca mostra "salvo" antes da confirmação do servidor; cada exercício mostra seu estado real.
- [ ] O aluno vê os ciclos e treinos ativos e agenda um treino para uma data, com mensagens claras para os erros do backend.
- [ ] Sair da conta nunca descarta registros não enviados sem o aluno decidir.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Editar ou apagar uma execução de dia anterior (`PUT`/`DELETE /diary/exercise-executions`) | Pertence a `diary-history`; aqui só o upsert do treino em andamento. |
| Desagendar um treino (`DELETE /diary/calendar/schedule/{date}`) | Passou para a feature `training-adjustments` (UNSCH-01 a 14), com guarda no servidor. |
| Calendário mensal, PDF do dia, notas por exercício | `diary-history`. O campo `notes` é sempre enviado como `null`. |
| Registro por série no backend | Decisão D5: o backend guarda só a string agregada; mudar isso é outra feature no backend. |
| Aviso do fim do descanso com o app em segundo plano (notificação local) | Decisão do responsável: o timer vale só com o app aberto, sem `expo-notifications`. |
| Envio da fila com o app fechado (background fetch) | O envio acontece com o app em primeiro plano; evita permissões e tarefas de segundo plano. |
| Criar exercício avulso (`is_custom`) | O app só mostra e registra exercícios que o backend devolve. |
| Resolver conflito entre dois aparelhos do mesmo aluno | O upsert do servidor aplica o último envio; sem mesclagem. |
| Persistência de estado do timer ao fechar o app | O timer é descartável; ao reabrir não há descanso em andamento. |
| Dados de frequência cardíaca e dispositivos na tela de treino | `home-dashboard` e `profile-devices`. |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Fatiamento do escopo | Uma spec; P1 = executar, rascunho, fila, sair com pendentes; P2 = descanso, ciclos, agendar; P3 = vídeos | Mantém o roadmap do CLAUDE.md; o P1 entrega valor sozinho | y |
| Sair com registros pendentes | Diálogo com a contagem: "Tentar enviar agora", "Sair e descartar", "Cancelar"; sem conexão só descartar, após confirmar | Evita perda silenciosa e não deixa dados de saúde no aparelho depois do Sair | y |
| Timer de descanso | Só com o app aberto, tela mantida ativa e vibração no fim | Sem permissão de notificação nem dependência nova | y |
| Quando um exercício conta como "concluído" e é enviado | Ao tocar "Concluir exercício"; a tela de execução também permite concluir com séries sem marcar | O backend só recebe a string agregada; enviar a cada toque geraria tráfego sem ganho | n |
| `sets_completed` e `reps_completed` | `sets_completed` = número de séries marcadas; `reps_completed` = `planned_reps` do servidor (`null` se ausente) | A web envia as séries planejadas; o número de séries marcadas é igual a elas quando o aluno termina o exercício, e só difere ao concluir mais cedo | n |
| Formato de `actual_weight` | Pirâmide (`planned_reps` com 2 ou mais valores separados por `-`): valores unidos por `-` mais `kg`, por exemplo `"40-42.5-45kg"`; caso contrário o valor único sem unidade, por exemplo `"40"`; sem carga, `""` | Segue a convenção da web e o formato de `weight` devolvido pelo backend | n |
| Pré-preenchimento da carga | Mesmo algoritmo da web: tira `kg`, separa por `-`; se o número de valores é igual ao de séries da pirâmide usa um por série; se há um valor, repete em todas; senão deixa vazio | Reproduz o comportamento que o aluno já conhece | n |
| Passo e limites da carga | Botões de ±2,5 kg; valor entre 0 e 999 com no máximo 1 casa decimal; vírgula aceita e convertida em ponto; campo vazio vale peso corporal | Limites práticos de academia; o backend não define limite | n |
| Séries marcáveis | Número de séries = quantidade de valores da pirâmide, senão `planned_sets`; se `planned_sets` é nulo, 1 | Sem série planejada ainda é possível registrar a carga | n |
| Exercícios de aquecimento e alongamento (`is_aquecimento`, `is_alongamento`) | Têm o mesmo cartão e a mesma regra; carga vazia vale peso corporal | O backend aceita upsert para qualquer exercício do template | n |
| Pré-carga do treino de hoje | Com sessão e conexão, o app busca `GET /diary/exercises/{hoje}` em segundo plano e guarda o resultado (404 ignorado) | Permite abrir o treino na academia sem sinal | n |
| Tempo de descanso | Extraído de `details` (`<n>seg`, `Descanso: 60s`, `2 min de Descanso`, como o site e a IA gravam); sem o trecho, não há timer | O backend não tem campo próprio de descanso | n |
| Reenvio | Espera de 5 s, 15 s, 45 s, 2 min e 5 min (teto), reiniciada ao voltar a conexão e ao voltar ao primeiro plano | Não martela o backend com rede ruim | n |
| Erros do backend sem nova tentativa | 400, 404 e 422 viram "precisa de atenção"; 401 de token segue o refresh do `mobile-auth`; demais 4xx também viram "precisa de atenção"; 408, 429 e 5xx são repetidos | Repetir um 4xx definitivo nunca resolve | n |
| Escopo por usuário | Rascunho, fila e cache guardam o `user.id`; só o usuário da sessão atual os vê e envia; ao entrar um usuário diferente, os de outro usuário são apagados | Aparelho compartilhado não mistura nem vaza dados | n |
| Sessão encerrada sem o aluno sair (expirada ou conta de treinador) | A fila e os rascunhos do usuário ficam e voltam a valer quando o mesmo usuário entrar de novo | Perder registros por um refresh vencido seria pior que guardá-los | n |
| Retenção | Rascunho de exercício já confirmado é apagado 7 dias depois da data do treino; itens pendentes e "precisa de atenção" nunca são apagados sozinhos | Limita dados no aparelho sem perder o que não foi enviado | n |
| Detalhe de um treino ainda não agendado | Só metadados (`name`, `level`, `frequency`, `exercise_count`, `scheduled_count`, período do ciclo); o backend não tem rota para o aluno ler os exercícios de um template não agendado | Verificado em `diary.py` e `training_cycles.py`; pedir rota nova bloquearia a parte P2 (decisão do responsável no Design) | y |
| Mudança em `mobile-auth` | O botão Sair passa por um portão da fila: `sessionManager.signOut` não muda; a tela chama o portão antes | Mantém o domínio de sessão sem conhecer a fila | n |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Executar o treino do dia ⭐ MVP

**User Story**: Como aluno, quero ver o treino de hoje e registrar a carga e as séries de cada exercício para acompanhar minha evolução sem papel.

**Why P1**: É a experiência principal do app.

**Acceptance Criteria**:

1. WHEN o aluno abre a rota `training/[date]` com `date` no formato `YYYY-MM-DD` e há conexão THEN the system SHALL chamar `GET /diary/exercises/{date}` e exibir `training_type` e os exercícios na ordem de `order`.  <!-- TRAIN-01 -->
2. IF `date` não é uma data válida no formato `YYYY-MM-DD` THEN the system SHALL exibir "Data inválida." sem chamar a API.  <!-- TRAIN-02 -->
3. IF a resposta é 404 THEN the system SHALL exibir "Nenhum treino agendado para este dia." e nenhum botão de executar.  <!-- TRAIN-03 -->
4. The system SHALL exibir um exercício por vez em cartão, com nome, categoria, `details` e, quando existirem, `last_session_weight` com `last_session_date`, sem exibir a carga sugerida (pedido do responsável em 2026-12-07).  <!-- TRAIN-04 -->
5. WHERE `planned_reps` tem 2 ou mais valores separados por `-` THEN the system SHALL exibir uma entrada de carga por série, na quantidade de valores; caso contrário SHALL exibir uma única entrada de carga para o exercício.  <!-- TRAIN-05 -->
6. WHEN o cartão é montado THEN the system SHALL pré-preencher as entradas de carga a partir de `weight` pelo algoritmo descrito em Assumptions.  (Origem do peso substituída por `session-load`, 2026-12-07.)  <!-- TRAIN-06 -->
7. WHEN o aluno toca em "+" ou "−" de uma entrada THEN the system SHALL somar ou subtrair 2,5 kg, sem passar de 999 nem ficar abaixo de 0.  <!-- TRAIN-07 -->
8. IF a carga digitada não é um número entre 0 e 999 com no máximo 1 casa decimal (vírgula aceita) THEN the system SHALL exibir "Informe uma carga válida (0 a 999 kg)." na entrada e SHALL NOT permitir concluir o exercício.  <!-- TRAIN-08 -->
9. WHEN o aluno toca no check de uma série THEN the system SHALL alternar a marcação dessa série e acionar uma vibração curta.  <!-- TRAIN-09 -->
10. The system SHALL exibir uma barra de progresso com o número de exercícios concluídos sobre o total e o texto "N de M exercícios".  <!-- TRAIN-10 -->
11. WHEN o aluno desliza para o lado ou toca em "Anterior" ou "Próximo" THEN the system SHALL trocar para o exercício vizinho, sem perder as cargas e marcações digitadas.  <!-- TRAIN-11 -->
12. WHEN o aluno toca em "Concluir exercício" com todas as cargas válidas THEN the system SHALL gravar o estado no rascunho (TRAIN-16), enfileirar o envio (TRAIN-24) e avançar para o próximo exercício.  (O avanço automático foi substituído por `exercise-toggle`, 2026-12-07.)  <!-- TRAIN-12 -->
13. WHEN o exercício é concluído THEN the system SHALL montar `actual_weight` no formato de Assumptions (`"40-42.5-45kg"` para pirâmide, `"40"` para valor único, `""` sem carga; em pirâmide com séries em branco, SHALL omitir as séries vazias, de modo que `["40","","45"]` vira `"40-45kg"` e `["40","",""]` vira `"40kg"`), `sets_completed` com o número de séries marcadas e `reps_completed` com `planned_reps`.  <!-- TRAIN-13 -->
14. WHEN todos os exercícios do treino estão com envio confirmado pelo servidor THEN the system SHALL exibir "Treino concluído".  <!-- TRAIN-14 -->
15. WHEN o aluno altera carga ou séries de um exercício já concluído THEN the system SHALL tirá-lo do estado "salvo no servidor", e SHALL exigir tocar de novo em "Concluir exercício" para reenviar.  <!-- TRAIN-15 -->

**Independent Test**: Com o backend local e um aluno com treino agendado hoje, abrir `training/<hoje>`, ajustar a carga de um exercício, marcar as séries, tocar em "Concluir exercício" e ver o avanço e a barra de progresso.

---

### P1: Rascunho local que sobrevive ao fechamento do app ⭐ MVP

**User Story**: Como aluno, quero que o que já digitei não suma se o app fechar ou o celular travar.

**Why P1**: A academia tem sinal ruim e o app pode ser encerrado pelo sistema.

**Acceptance Criteria**:

1. WHEN o aluno altera uma carga, marca ou desmarca uma série ou conclui um exercício THEN the system SHALL gravar o estado no SQLite antes de atualizar qualquer indicador de estado.  <!-- TRAIN-16 -->
2. WHEN o aluno reabre o treino do mesmo `schedule_id` depois de fechar o app THEN the system SHALL restaurar as cargas, as séries marcadas e os exercícios concluídos do rascunho sobre os dados vindos do servidor.  <!-- TRAIN-17 -->
3. The system SHALL guardar cada rascunho com o `user.id` da sessão e SHALL mostrar e enviar somente os do usuário atual.  <!-- TRAIN-18 -->
4. IF a gravação no SQLite falha THEN the system SHALL manter o estado em memória, exibir "Não foi possível guardar no aparelho. Não feche o app." e SHALL NOT marcar o exercício como pendente de envio.  <!-- TRAIN-19 -->
5. WHEN o app abre com sessão e conexão THEN the system SHALL buscar `GET /diary/exercises/{hoje}` em segundo plano e guardar a resposta, ignorando o 404.  <!-- TRAIN-20 -->
6. IF não há conexão ao abrir `training/[date]` e existe resposta guardada para essa data THEN the system SHALL exibir o treino guardado com o selo "Dados de <data e hora da última atualização>".  <!-- TRAIN-21 -->
7. IF não há conexão e não existe resposta guardada THEN the system SHALL exibir "Sem conexão e este treino ainda não foi baixado."  <!-- TRAIN-22 -->
8. WHEN o app abre THEN the system SHALL apagar os rascunhos de exercícios confirmados cuja data de treino tem mais de 7 dias, e SHALL NOT apagar itens pendentes nem "precisa de atenção".  <!-- TRAIN-23 -->

**Independent Test**: Mudar a carga e as séries, fechar o app à força, reabrir e ver os mesmos valores; repetir em modo avião.

---

### P1: Enviar os registros com fila offline ⭐ MVP

**User Story**: Como aluno, quero que meus registros cheguem ao servidor quando a conexão voltar e saber o que já foi salvo.

**Why P1**: Sem isso o aluno não confia no app na academia.

**Acceptance Criteria**:

1. WHEN um exercício é concluído THEN the system SHALL enfileirar um item com a chave `user.id:schedule_id:exercise_id` e o payload de TRAIN-13, e SHALL manter só o item mais recente por chave, substituindo um pendente anterior.  <!-- TRAIN-24 -->
2. WHILE há conexão e existem itens pendentes the system SHALL enviar `POST /diary/exercise-executions`, um item por vez, na ordem em que foram enfileirados.  <!-- TRAIN-25 -->
3. WHEN o servidor responde 2xx THEN the system SHALL marcar o item como "Salvo no servidor" e SHALL NOT exibir esse estado antes dessa resposta.  <!-- TRAIN-26 -->
4. The system SHALL exibir em cada exercício um destes estados: "Não concluído", "Pendente de envio", "Enviando…", "Salvo no servidor" ou "Precisa de atenção".  (Rótulos substituídos por `exercise-toggle` TOG-14 e TOG-15, 2026-12-07.)  <!-- TRAIN-27 -->
5. IF o envio falha por erro de rede, tempo esgotado, 408, 429 ou 5xx THEN the system SHALL manter o item pendente e tentar de novo após 5 s, 15 s, 45 s, 2 min e depois a cada 5 min, enviando na hora os itens em espera ao voltar a conexão e ao voltar ao primeiro plano, sem zerar o contador de tentativas (a próxima falha usa o atraso seguinte).  <!-- TRAIN-28 -->
6. IF o servidor responde 400, 404, 422 ou outro 4xx que não seja 401, 408 ou 429 THEN the system SHALL marcar o item como "Precisa de atenção", não repeti-lo sozinho e exibir "Este exercício não pôde ser salvo. Toque para tentar de novo."  <!-- TRAIN-29 -->
7. WHEN o aluno toca em "Tentar de novo" num item "Precisa de atenção" THEN the system SHALL voltá-lo a pendente e enviar.  <!-- TRAIN-30 -->
8. WHEN o aluno toca em "Descartar" num item "Precisa de atenção" THEN the system SHALL apagar o item da fila e o rascunho do exercício e exibi-lo como "Não concluído".  <!-- TRAIN-31 -->
9. IF o envio recebe o 401 de token inválido THEN the system SHALL deixar o refresh de `mobile-auth` agir e, se a sessão terminar, SHALL manter o item pendente sem descartá-lo.  <!-- TRAIN-32 -->
10. WHEN um exercício é alterado e concluído de novo enquanto seu envio está em andamento THEN the system SHALL enfileirar o novo estado para depois do envio em curso, sem enviar dois pedidos da mesma chave ao mesmo tempo.  <!-- TRAIN-33 -->
11. WHEN o app abre THEN the system SHALL retomar os itens pendentes do usuário atual, tratando um item que estava "Enviando…" como pendente.  <!-- TRAIN-34 -->
12. WHILE não há conexão the system SHALL exibir o aviso "Sem conexão. Seus registros ficam no aparelho e são enviados quando a conexão voltar."  <!-- TRAIN-35 -->
13. WHEN entra na sessão um usuário diferente do dono dos itens guardados THEN the system SHALL apagar os rascunhos, a fila e as respostas guardadas do outro usuário.  <!-- TRAIN-36 -->
14. WHEN a sessão termina por expiração ou por conta de treinador THEN the system SHALL manter os rascunhos e a fila do usuário e SHALL NOT enviá-los até o mesmo usuário entrar de novo.  <!-- TRAIN-37 -->
15. The system SHALL NOT escrever em log, rota, parâmetro de navegação nem mensagem de erro o payload dos registros ou os tokens.  <!-- TRAIN-38 -->

**Independent Test**: Em modo avião, concluir dois exercícios e ver "Pendente de envio"; religar a rede e ver "Salvo no servidor"; conferir o registro na web.

---

### P1: Sair da conta com registros pendentes ⭐ MVP

**User Story**: Como aluno, quero ser avisado se ainda há registros não enviados antes de sair, para não perdê-los sem querer.

**Why P1**: A feature cria dados locais que o Sair do `mobile-auth` não conhecia.

**Acceptance Criteria**:

1. WHEN o aluno toca em "Sair" e há itens pendentes ou "precisa de atenção" do usuário atual THEN the system SHALL exibir um diálogo com a contagem e as ações "Tentar enviar agora", "Sair e descartar" e "Cancelar", sem encerrar a sessão.  <!-- TRAIN-39 -->
2. WHEN o aluno toca em "Tentar enviar agora" com conexão THEN the system SHALL enviar os pendentes e, se todos forem confirmados, SHALL encerrar a sessão; se restar algum, SHALL voltar ao diálogo com a contagem restante.  <!-- TRAIN-40 -->
3. IF não há conexão THEN the system SHALL exibir no diálogo apenas "Sair e descartar" e "Cancelar", com o texto "Os N registros não enviados serão perdidos." (com N = 1: "O 1 registro não enviado será perdido.")  <!-- TRAIN-41 -->
4. WHEN o aluno toca em "Sair e descartar" THEN the system SHALL apagar rascunhos, fila e respostas guardadas do usuário e depois encerrar a sessão pelo fluxo de `mobile-auth`.  <!-- TRAIN-42 -->
5. WHEN o aluno toca em "Sair" e não há itens pendentes THEN the system SHALL apagar rascunhos e respostas guardadas do usuário e encerrar a sessão sem diálogo.  <!-- TRAIN-43 -->

**Independent Test**: Concluir um exercício em modo avião, tocar em Sair e ver o diálogo; escolher "Cancelar" e continuar logado.

---

### P2: Timer de descanso

**User Story**: Como aluno, quero um contador de descanso entre as séries sem olhar o relógio.

**Why P2**: Melhora a execução, mas o registro funciona sem ele.

**Acceptance Criteria**:

1. WHERE `details` traz o descanso escrito como `<n>seg`, `Descanso: 60s`, `2min de Descanso` ou `45-60s` (número sem unidade vale segundos, faixa vale o maior tempo) THEN the system SHALL usar esse tempo como descanso do exercício; caso contrário SHALL NOT exibir o timer.  <!-- TRAIN-44 -->
2. WHEN o aluno marca uma série que não é a última do exercício THEN the system SHALL iniciar a contagem regressiva e exibir os segundos restantes.  <!-- TRAIN-45 -->
3. The system SHALL calcular os segundos restantes a partir do instante final do descanso, nunca contando os ticks do relógio.  <!-- TRAIN-46 -->
4. WHEN a contagem chega a 0 THEN the system SHALL vibrar uma vez e exibir "Descanso concluído".  <!-- TRAIN-47 -->
5. WHEN o aluno toca em "Pular descanso" THEN the system SHALL encerrar a contagem sem vibrar.  <!-- TRAIN-48 -->
6. WHILE a tela de execução está em foco e há descanso em andamento the system SHALL manter a tela acesa, e SHALL liberá-la ao sair da tela ou ao terminar o descanso.  <!-- TRAIN-49 -->
7. WHEN o app volta ao primeiro plano THEN the system SHALL recalcular o tempo restante pelo instante final; se já passou, SHALL exibir "Descanso concluído" sem vibrar. A vibração do TRAIN-47 só ocorre se o fim acontece até 2 s depois do instante previsto.  <!-- TRAIN-50 -->
8. The system SHALL NOT gravar o timer no SQLite nem enviá-lo ao backend.  <!-- TRAIN-51 -->

**Independent Test**: Marcar a primeira série de um exercício com "45seg de Descanso" e ver a contagem de 45 s terminar com vibração.

---

### P2: Ver ciclos e treinos ativos

**User Story**: Como aluno, quero ver os ciclos ativos e os treinos de cada um para saber o que posso executar.

**Why P2**: Sem isso o aluno só chega ao treino por uma data conhecida.

**Acceptance Criteria**:

1. WHEN o aluno abre a aba Treinos com conexão THEN the system SHALL chamar `GET /diary/calendar/cycle-trainings` e listar os ciclos ativos e, em cada um, seus treinos.  <!-- TRAIN-52 -->
2. WHEN o aluno toca num treino THEN the system SHALL exibir o detalhe com nome, nível, frequência, número de exercícios, quantas vezes já foi agendado e o período do ciclo, vindos de `cycle-trainings`; os exercícios, séries e cargas aparecem na execução, depois de agendar.  <!-- TRAIN-53 -->
3. IF não há ciclo ativo THEN the system SHALL exibir "Nenhum ciclo ativo. Fale com seu treinador."  <!-- TRAIN-54 -->
4. IF a carga da lista falha por rede ou erro do servidor e há resposta guardada THEN the system SHALL exibir a lista guardada com o selo "Atualizado há <tempo>" e um botão "Tentar de novo".  <!-- TRAIN-55 -->
5. IF a carga falha e não há resposta guardada THEN the system SHALL exibir "Não foi possível carregar os treinos." e o botão "Tentar de novo".  <!-- TRAIN-56 -->
6. WHERE o treino de hoje já está agendado THEN the system SHALL marcar o cartão com "Agendado para hoje" e abrir `training/<hoje>` ao toque, sem botão separado (mudança pedida pelo responsável em 2026-12-07).  <!-- TRAIN-57 -->

**Independent Test**: Com um aluno com ciclo ativo, abrir a aba Treinos e navegar até o detalhe de um treino.

---

### P2: Agendar um treino

**User Story**: Como aluno, quero agendar um treino do meu ciclo para hoje ou outra data.

**Why P2**: O treino precisa estar agendado para ser executado.

**Acceptance Criteria**:

1. WHEN o aluno escolhe "Agendar para hoje" ou uma data e confirma, com conexão THEN the system SHALL chamar `POST /diary/calendar/schedule` com `{training_date, template_id, cycle_id}` do treino escolhido.  <!-- TRAIN-58 -->
2. IF não há conexão THEN the system SHALL exibir "Agendar precisa de internet." e SHALL NOT enfileirar o pedido.  <!-- TRAIN-59 -->
3. IF a resposta é 409 THEN the system SHALL exibir "Este dia já tem exercícios registrados de outro treino." e SHALL NOT alterar nada local.  <!-- TRAIN-60 -->
4. IF a resposta é 400 THEN the system SHALL exibir "Este treino não está disponível nesta data."  <!-- TRAIN-61 -->
5. WHEN a resposta é 2xx THEN the system SHALL atualizar a lista de treinos e oferecer "Executar agora", que abre `training/<data>`.  <!-- TRAIN-62 -->
6. WHILE um pedido de agendamento está em andamento the system SHALL desabilitar o botão de confirmar e SHALL NOT enviar um segundo pedido.  <!-- TRAIN-63 -->

**Independent Test**: Agendar um treino para hoje; repetir com outro template no mesmo dia depois de registrar um exercício e ver a mensagem do 409.

---

### P3: Vídeos de demonstração

**User Story**: Como aluno, quero abrir o vídeo de um exercício para lembrar a execução.

**Why P3**: Ajuda, mas o treino não depende disso.

**Acceptance Criteria**:

1. WHERE o exercício tem `urls` com endereços `https` THEN the system SHALL exibir um botão "Ver vídeo" por endereço, que o abre no navegador ou no aplicativo do sistema. (Substituído por VID-01 a VID-08 de `training-adjustments`: o vídeo de YouTube passa a tocar dentro do cartão.)  <!-- TRAIN-64 -->
2. IF um endereço de `urls` não usa `https` THEN the system SHALL ignorá-lo e SHALL NOT exibir botão para ele.  <!-- TRAIN-65 -->

**Independent Test**: Abrir um exercício com `urls` e tocar em "Ver vídeo".

---

## Edge Cases

- IF o app é fechado com um item "Enviando…" THEN the system SHALL reenviá-lo na abertura seguinte, e o upsert idempotente SHALL manter o mesmo estado no servidor (TRAIN-34).
- IF `exercises` vem vazio THEN the system SHALL exibir "Este treino não tem exercícios." sem botão de executar.
- IF a resposta de `GET /diary/exercises/{date}` não passa pela validação do formato THEN the system SHALL exibir "Não foi possível carregar o treino." e SHALL NOT exibir dados parciais.
- WHEN o treino é aberto de novo e o servidor devolve cargas diferentes das do rascunho THEN the system SHALL mostrar as cargas do rascunho (TRAIN-17).
- IF o aluno conclui o mesmo exercício duas vezes seguidas sem mudança THEN the system SHALL manter um único item na fila para a chave (TRAIN-24).
- WHEN `planned_sets` é 0 ou nulo e não é pirâmide THEN the system SHALL exibir 1 série marcável.
- WHEN a data do treino é anterior a hoje THEN the system SHALL permitir registrar do mesmo modo; o backend decide se aceita.

## Implicit-requirement dimensions (closure sweep)

| Dimension | Coverage |
| --------- | -------- |
| Input validation & bounds | TRAIN-02, TRAIN-07, TRAIN-08, TRAIN-65; limites de carga em Assumptions |
| Failure / partial-failure states | TRAIN-19, TRAIN-28, TRAIN-29, TRAIN-55, TRAIN-56; edge cases de resposta inválida e treino vazio |
| Idempotency / retry / duplicate handling | TRAIN-24, TRAIN-28, TRAIN-33, TRAIN-34, TRAIN-63 |
| Auth boundaries & rate limits | TRAIN-18, TRAIN-32, TRAIN-36, TRAIN-37; 429 em TRAIN-28 |
| Concurrency / ordering | TRAIN-25, TRAIN-33 |
| Data lifecycle / expiry | TRAIN-23, TRAIN-36, TRAIN-42, TRAIN-43, TRAIN-37 |
| Observability | TRAIN-38; N/A para métricas e telemetria: o app não envia telemetria nesta feature |
| External-dependency failure | TRAIN-21, TRAIN-22, TRAIN-35, TRAIN-41, TRAIN-55, TRAIN-59 |
| State-transition integrity | TRAIN-15, TRAIN-26, TRAIN-27, TRAIN-29 a TRAIN-31, TRAIN-39 a TRAIN-42 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| TRAIN-01 | P1: Executar o treino do dia | Specify | Verified |
| TRAIN-02 | P1: Executar o treino do dia | Specify | Verified |
| TRAIN-03 | P1: Executar o treino do dia | Specify | Verified |
| TRAIN-04 | P1: Executar o treino do dia | Specify | Verified |
| TRAIN-05 | P1: Executar o treino do dia | Specify | Verified |
| TRAIN-06 | P1: Executar o treino do dia | Specify | Verified |
| TRAIN-07 | P1: Executar o treino do dia | Specify | Verified |
| TRAIN-08 | P1: Executar o treino do dia | Specify | Verified |
| TRAIN-09 | P1: Executar o treino do dia | Specify | Verified |
| TRAIN-10 | P1: Executar o treino do dia | Specify | Verified |
| TRAIN-11 | P1: Executar o treino do dia | Specify | Verified |
| TRAIN-12 | P1: Executar o treino do dia | Specify | Verified |
| TRAIN-13 | P1: Executar o treino do dia | Specify | Verified (um limite sem teste) |
| TRAIN-14 | P1: Executar o treino do dia | Specify | Verified |
| TRAIN-15 | P1: Executar o treino do dia | Specify | Verified |
| TRAIN-16 | P1: Rascunho local que sobrevive ao fechamento do app | Specify | Verified |
| TRAIN-17 | P1: Rascunho local que sobrevive ao fechamento do app | Specify | Verified |
| TRAIN-18 | P1: Rascunho local que sobrevive ao fechamento do app | Specify | Verified |
| TRAIN-19 | P1: Rascunho local que sobrevive ao fechamento do app | Specify | Verified |
| TRAIN-20 | P1: Rascunho local que sobrevive ao fechamento do app | Specify | Verified |
| TRAIN-21 | P1: Rascunho local que sobrevive ao fechamento do app | Specify | Verified |
| TRAIN-22 | P1: Rascunho local que sobrevive ao fechamento do app | Specify | Verified |
| TRAIN-23 | P1: Rascunho local que sobrevive ao fechamento do app | Specify | Verified |
| TRAIN-24 | P1: Enviar os registros com fila offline | Specify | Verified |
| TRAIN-25 | P1: Enviar os registros com fila offline | Specify | Verified |
| TRAIN-26 | P1: Enviar os registros com fila offline | Specify | Verified |
| TRAIN-27 | P1: Enviar os registros com fila offline | Specify | Verified |
| TRAIN-28 | P1: Enviar os registros com fila offline | Specify | Verified |
| TRAIN-29 | P1: Enviar os registros com fila offline | Specify | Verified |
| TRAIN-30 | P1: Enviar os registros com fila offline | Specify | Verified |
| TRAIN-31 | P1: Enviar os registros com fila offline | Specify | Verified |
| TRAIN-32 | P1: Enviar os registros com fila offline | Specify | Verified |
| TRAIN-33 | P1: Enviar os registros com fila offline | Specify | Verified |
| TRAIN-34 | P1: Enviar os registros com fila offline | Specify | Verified |
| TRAIN-35 | P1: Enviar os registros com fila offline | Specify | Verified |
| TRAIN-36 | P1: Enviar os registros com fila offline | Specify | Verified |
| TRAIN-37 | P1: Enviar os registros com fila offline | Specify | Verified |
| TRAIN-38 | P1: Enviar os registros com fila offline | Specify | Verified |
| TRAIN-39 | P1: Sair da conta com registros pendentes | Specify | Verified |
| TRAIN-40 | P1: Sair da conta com registros pendentes | Specify | Verified |
| TRAIN-41 | P1: Sair da conta com registros pendentes | Specify | Verified |
| TRAIN-42 | P1: Sair da conta com registros pendentes | Specify | Verified |
| TRAIN-43 | P1: Sair da conta com registros pendentes | Specify | Verified |
| TRAIN-44 | P2: Timer de descanso | Specify | Verified |
| TRAIN-45 | P2: Timer de descanso | Specify | Verified |
| TRAIN-46 | P2: Timer de descanso | Specify | Verified |
| TRAIN-47 | P2: Timer de descanso | Specify | Verified |
| TRAIN-48 | P2: Timer de descanso | Specify | Verified |
| TRAIN-49 | P2: Timer de descanso | Specify | Verified |
| TRAIN-50 | P2: Timer de descanso | Specify | Verified (um limite sem teste) |
| TRAIN-51 | P2: Timer de descanso | Specify | Verified |
| TRAIN-52 | P2: Ver ciclos e treinos ativos | Specify | Verified |
| TRAIN-53 | P2: Ver ciclos e treinos ativos | Specify | Verified |
| TRAIN-54 | P2: Ver ciclos e treinos ativos | Specify | Verified |
| TRAIN-55 | P2: Ver ciclos e treinos ativos | Specify | Verified |
| TRAIN-56 | P2: Ver ciclos e treinos ativos | Specify | Verified |
| TRAIN-57 | P2: Ver ciclos e treinos ativos | Specify | Verified |
| TRAIN-58 | P2: Agendar um treino | Specify | Verified |
| TRAIN-59 | P2: Agendar um treino | Specify | Verified |
| TRAIN-60 | P2: Agendar um treino | Specify | Verified |
| TRAIN-61 | P2: Agendar um treino | Specify | Verified |
| TRAIN-62 | P2: Agendar um treino | Specify | Verified |
| TRAIN-63 | P2: Agendar um treino | Specify | Verified |
| TRAIN-64 | P3: Vídeos de demonstração | Specify | Verified |
| TRAIN-65 | P3: Vídeos de demonstração | Specify | Verified |

**Coverage:** 65 total, 63 verified, 2 com um limite sem teste (TRAIN-13 e TRAIN-50, `validation.md`)

## Success Criteria

- [ ] Com o backend local, um aluno de teste conclui o treino de hoje no Expo Go em modo avião, fecha o app, reabre, religa a rede e vê todos os exercícios "Salvo no servidor", com os mesmos valores na web.
- [ ] Um teste automatizado com rede e relógio simulados cobre a fila: coalescência por chave, repetição com espera crescente, 4xx sem repetição e retomada após reinício.
- [ ] Um teste prova que nenhum rótulo "Salvo no servidor" aparece antes da resposta 2xx.
- [ ] Um teste prova que rascunho, fila e cache de outro usuário nunca aparecem nem são enviados com outra conta.
- [ ] O diálogo de Sair mostra a contagem correta e "Sair e descartar" apaga os dados locais do usuário.
- [ ] `npm run typecheck`, `npm run lint` e `npm test` passam.
