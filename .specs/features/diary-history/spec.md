# Diário e Histórico (diary-history) — Specification

## Problem Statement

O aluno executa treinos pelo app, mas não consegue consultar o que já fez: não vê em que dias treinou, que cargas registrou nem se está evoluindo ao longo do ciclo. Esta feature entrega a aba **Diário**: um calendário mensal (treino agendado, treino concluído e zona de frequência cardíaca), o detalhe de cada dia com as cargas registradas e a progressão por ciclo (aderência e evolução da carga por exercício). Tudo é leitura; corrigir uma carga continua sendo feito na execução do treino.

## Contrato do backend usado (verificado no repositório privado, sem mudança de backend)

| Chamada | O que o app usa |
| ------- | --------------- |
| `GET /diary/calendar/month?year&month` | `days[]` com `date`, `scheduled_training` (nome do treino ou nulo), `has_heart_rate_data`, `avg_hr`, `max_hr`, `intensity_zone` (`"Zona 0"` a `"Zona 5"` ou `"Sem FC"`), `calories`; `summary.total_days_scheduled` e `summary.total_activities`. `zone_color` é ignorado. `has_workout_log` e `summary.total_workouts_logged` e `completion_rate` **não são usados**: o backend não os preenche. |
| `GET /diary/exercises/{date}` | `schedule_id`, `training_type`, exercícios em `order`. O campo `weight` é a carga **sugerida** (execução da sessão, senão a última, senão o padrão): não prova que houve registro. |
| `GET /diary/exercise-executions?schedule_id=` | Execuções do agendamento: `exercise_id`, `actual_weight` (`"40-45kg"`, `"85kg"`, `""` = peso corporal), `sets_completed`, `executed_at`, `exercise_name`. Só estas linhas provam que uma carga foi registrada. |
| `GET /diary/calendar/cycle-trainings` | Ciclos **ativos e ainda não encerrados**, com `scheduled_count` e, após o deploy do backend de `training-adjustments`, `scheduled_dates: [{date, has_executions}]`. |

O app autentica por token e nunca envia `google_id`. Esta feature não muda o backend. A parte que depende de `scheduled_dates` (marca de treino concluído e progressão) só aparece depois do deploy do backend, que exige autorização separada do responsável (AD-005, UNSCH-14).

## Goals

- [ ] O aluno vê, mês a mês (24 meses para trás, 12 para a frente), em que dias havia treino, em quais concluiu e a zona de FC, sem depender de cor.
- [ ] O aluno abre qualquer dia e vê o treino com a carga que **registrou** em cada exercício, sem confundir com a carga sugerida.
- [ ] O aluno vê, por ciclo ativo, quantos treinos concluiu dos agendados e como a carga de cada exercício evoluiu entre as sessões.
- [ ] Mês e dia já consultados abrem sem conexão, sempre rotulados como dados guardados.

## Out of Scope

Explicitamente excluído para evitar crescimento de escopo.

| Feature | Reason |
| ------- | ------ |
| Apagar ou corrigir carga na tela do dia | A correção é feita em `training/<date>` (offline); apagar exigiria regra e deploy no backend (AD-005). |
| Progressão de ciclos encerrados | `cycle-trainings` só devolve ciclos ativos; listar os encerrados exige endpoint novo no backend. |
| Gráficos de carga e de FC, curva de FC, composição corporal | Pertencem a `evolution`. Aqui a progressão é uma lista com variação. |
| PDF do dia (`/diary/pdf/{date}`) | P3 do plano, fora desta feature. |
| Marca de "concluído" para dias fora dos ciclos ativos | Sem endpoint barato; o dia continua abrindo e mostrando as cargas no detalhe. |
| Visão do treinador ou de outro aluno | O app é do aluno. |
| Notificações, compartilhamento, filtros além do mês | Não pedidos. |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Detalhe do dia: ler, corrigir ou apagar | Leitura, com botão "Abrir treino" que leva a `training/<date>`; sem apagar | Decisão do responsável: leitura + abrir para editar | y |
| Significado de "progressão por ciclo" | Aderência (concluídos de agendados) + evolução da carga por exercício | Decisão do responsável | y |
| Calendário | Cor da zona de FC + marca de treino | Decisão do responsável | y |
| Leitura offline | Cópia no SQLite por usuário (AD-004), rotulada como guardada | Decisão do responsável | y |
| Quando um dia conta como "concluído" | Somente com todos os exercícios do treino concluídos (DIARY-40) | Pedido do responsável em 2026-12-07, que substitui o padrão anterior (um exercício bastava) | y |
| Semana começa em | Domingo (Dom a Sáb) | Padrão do calendário em pt-BR e da web | n |
| Limites de navegação do mês | 24 meses antes do mês atual e 12 depois | Cobre o histórico útil sem meses vazios infinitos; evita consultas sem fim | n |
| Zona de FC no calendário | Chip com texto `Z0`..`Z5` ou `S/FC`, cor de tokens do tema por zona; a cor `zone_color` do servidor nunca é usada | CLAUDE.md: cores só de tokens; a cor sozinha não pode carregar a informação | n |
| Carga "registrada" | Só `actual_weight` de `exercise-executions` (ou o rascunho concluído do aparelho); nunca `weight` de `exercises/{date}` | `weight` é sugestão resolvida pelo servidor | n |
| Variação entre sessões | Compara o maior número de `actual_weight` de cada sessão; texto `+2,5 kg`, `−5 kg` ou `igual`; sem número (peso corporal) não tem variação | Pirâmide `"40-45kg"` tem um valor por série; o maior é a carga de topo | n |
| Custo da progressão | 2 chamadas por sessão com `has_executions` (`exercises/{date}` para o `schedule_id`, `exercise-executions`), carregadas só ao abrir o treino, no máximo 3 ao mesmo tempo | Não existe endpoint por ciclo; carregar sob demanda evita rajada | n |
| Cópias guardadas | Uma linha por chave (`calendar:YYYY-MM`, `executions:<schedule_id>`; `exercises:<date>` e `cycle-trainings` já existem), regravada a cada leitura boa e apagada com os dados do usuário (AD-004); sem limite extra | Linhas pequenas; só crescem com o que o aluno abre | n |
| Dia sem treino agendado | O detalhe abre e mostra "Nenhum treino agendado para este dia." (mais o bloco de FC se houver atividade) | Atividade do relógio pode existir sem treino | n |
| Resumo do mês | Campo ausente de `summary` mostra 0; `summary` ausente não mostra o resumo | 0 é o que o backend quer dizer; sem resumo não há o que afirmar. Um campo ausente e um 0 real parecem iguais | n |
| Idade do selo "Atualizado há" | Calculada na montagem do selo, sem relógio vivo | Rótulo grosseiro; a tela remonta o selo a cada reabertura | n |
| Atividade sem FC (DIARY-22) | O aluno treinou sem usar relógio (há carga registrada ou pendente de envio no dia), ou o relógio registrou a atividade sem FC (zona "Sem FC" ou `calories` presente). É um cenário normal, sem zona | Definido pelo usuário em 2026-12-07 | y |
| Zona fora de 0 a 5 | Oculta (chip e linha de zona) | Segue DIARY-07 ao pé da letra | n |
| Ordem das mensagens vazias da progressão | Sem ciclo: "Nenhum ciclo ativo." vence "Disponível depois da atualização do servidor." | Sem ciclos não dá para saber a versão do backend | n |
| Botão "Voltar" em `diario/[date]` | A pilha não tem cabeçalho, então a tela traz "Voltar": volta se há histórico, senão vai para `/diario` | Sem ele não haveria saída visível da tela | n |
| Falha da progressão | "Não foi possível carregar a progressão. Tente de novo." com "Tentar de novo" | Texto não previsto nos critérios; segue o padrão dos demais erros | n |
| FC arredondada | FC média e máxima arredondadas ao inteiro mais próximo (DIARY-21) | Valores fracionários do relógio | n |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Calendário do mês ⭐ MVP

**User Story**: Como aluno, quero ver o mês com os dias de treino, os concluídos e a zona de FC, para saber como foi minha frequência.

**Why P1**: É a entrada da aba Diário e a base do detalhe.

**Acceptance Criteria**:

1. WHEN o aluno abre a aba "Diário" e há conexão THEN the system SHALL chamar `GET /diary/calendar/month` com o ano e o mês locais de hoje e exibir uma grade de semanas de domingo a sábado com todos os dias do mês.  <!-- DIARY-01 -->
2. The system SHALL exibir acima da grade o mês e o ano por extenso em português (por exemplo "Dezembro de 2026") e os botões "Mês anterior" e "Próximo mês".  <!-- DIARY-02 -->
3. WHILE o mês exibido é o 24º mês antes do atual, the system SHALL manter "Mês anterior" desabilitado; WHILE é o 12º depois do atual, SHALL manter "Próximo mês" desabilitado.  <!-- DIARY-03 -->
4. WHEN o aluno troca de mês THEN the system SHALL carregar o novo mês e exibir somente o resultado do mês escolhido por último, mesmo que uma resposta de outro mês chegue depois.  <!-- DIARY-04 -->
5. WHERE o dia tem `scheduled_training` THEN the system SHALL marcar o dia com um ponto decorativo, sem texto próprio, e SHALL incluir o nome do treino no rótulo de acessibilidade da célula (por exemplo "<data por extenso>, Treino A"), que é o que anuncia o treino agendado.  <!-- DIARY-05 -->
6. WHERE o dia está concluído (DIARY-40) THEN the system SHALL exibir um ícone de check e o rótulo de acessibilidade "Treino concluído".  <!-- DIARY-06 -->
7. WHERE o dia tem `intensity_zone` entre "Zona 0" e "Zona 5" THEN the system SHALL exibir um chip com o texto `Z0` a `Z5`; WHERE vale "Sem FC" THEN SHALL exibir o chip `S/FC`; para qualquer outro valor SHALL NOT exibir chip.  <!-- DIARY-07 -->
8. The system SHALL colorir o chip da zona somente com tokens do tema e SHALL NOT usar `zone_color` do servidor.  <!-- DIARY-08 -->
9. The system SHALL destacar o dia de hoje e SHALL expor em cada célula o rótulo de acessibilidade com a data por extenso, "hoje" no dia atual, o treino, "concluído" e a zona, quando existirem.  <!-- DIARY-09 -->
10. WHEN o mês carrega THEN the system SHALL exibir "Treinos agendados: N" e "Atividades: M" a partir de `summary.total_days_scheduled` e `summary.total_activities`, e SHALL NOT exibir `total_workouts_logged` nem `completion_rate`.  <!-- DIARY-10 -->
11. WHEN o aluno toca em um dia THEN the system SHALL abrir a rota `diario/<YYYY-MM-DD>` com a data como único parâmetro.  <!-- DIARY-11 -->
12. IF o carregamento do mês falha por erro do servidor ou rede e não há cópia guardada THEN the system SHALL exibir "Não foi possível carregar o mês. Tente de novo." com o botão "Tentar de novo" no lugar da grade, mantendo o cabeçalho e os botões de mês.  <!-- DIARY-12 -->
13. IF `cycle-trainings` falha ou não traz `scheduled_dates` com `completed`, e o calendário do mês não informa `completed` (DONE-06), THEN the system SHALL exibir a grade sem marcas de "concluído" e sem mensagem de erro, mantendo ponto, chip e resumo.  <!-- DIARY-13 -->

**Independent Test**: Abrir a aba, ver dezembro de 2026 com pontos nos dias de treino, check no dia concluído e `Z3` no dia com relógio; tocar em "Mês anterior" e ver novembro.

---

### P1: Detalhe do dia ⭐ MVP

**User Story**: Como aluno, quero abrir um dia e ver o treino com as cargas que registrei, para conferir o que fiz.

**Why P1**: É o que o calendário promete ao toque.

**Acceptance Criteria**:

1. IF `date` da rota não é uma data válida `YYYY-MM-DD` THEN the system SHALL exibir "Data inválida." sem chamar a API.  <!-- DIARY-14 -->
2. WHEN o aluno abre `diario/<date>` e há conexão THEN the system SHALL chamar `GET /diary/exercises/{date}` e, com o `schedule_id`, `GET /diary/exercise-executions`, e exibir a data por extenso, o `training_type` e os exercícios na ordem de `order`.  <!-- DIARY-15 -->
3. WHEN há execução para o exercício THEN the system SHALL exibir "Carga registrada: <actual_weight>" e, quando `sets_completed` existe, "<n> séries"; WHEN o `actual_weight` é vazio THEN SHALL exibir "Peso corporal".  <!-- DIARY-16 -->
4. WHEN não há execução para o exercício THEN the system SHALL NOT exibir texto sobre a carga (mudança pedida pelo responsável em 2026-12-07). Todo exercício com categoria exibe "Músculo trabalhado: <categoria>", ou "Tipo: <categoria>" quando ela é Alongamento, Mobilidade, Aquecimento, Condicionamento ou Cardio.  <!-- DIARY-17 -->
5. The system SHALL NOT exibir o `weight` de `exercises/{date}` como carga registrada.  <!-- DIARY-18 -->
6. WHERE o aparelho tem um exercício concluído desse dia ainda não confirmado pelo servidor THEN the system SHALL exibir a carga do rascunho com o selo "Pendente de envio" no lugar de "Sem carga registrada".  <!-- DIARY-19 -->
7. IF a resposta de `exercises/{date}` é 404, vazia ou não passa na validação THEN the system SHALL exibir "Nenhum treino agendado para este dia." sem botão "Abrir treino".  <!-- DIARY-20 -->
8. WHERE o dia tem `has_heart_rate_data` THEN the system SHALL exibir "FC média <avg_hr> bpm · máxima <max_hr> bpm" (FC média e máxima arredondadas ao inteiro mais próximo), a zona por extenso (por exemplo "Zona 3") e, quando existir, "<calories> kcal" arredondado.  <!-- DIARY-21 -->
9. WHERE o dia tem atividade sem FC (treino registrado sem relógio, ou atividade do relógio sem FC) THEN the system SHALL exibir "Atividade registrada sem frequência cardíaca" e, quando existir, "<calories> kcal", sem zona.  <!-- DIARY-22 -->
10. WHERE existe treino para a data THEN the system SHALL exibir o botão "Abrir treino", que navega para `training/<date>`, inclusive para datas passadas.  <!-- DIARY-23 -->
11. IF a carga das execuções falha mas os exercícios carregaram THEN the system SHALL listar os exercícios, exibir "Não foi possível carregar as cargas registradas." e o botão "Tentar de novo", e SHALL NOT exibir "Sem carga registrada".  <!-- DIARY-24 -->
12. IF o carregamento do dia falha e não há cópia guardada THEN the system SHALL exibir "Não foi possível carregar o dia. Tente de novo." com "Tentar de novo".  <!-- DIARY-25 -->
13. The system SHALL NOT colocar token, senha nem carga em rota, chave de consulta, log ou mensagem de erro (TRAIN-38).  <!-- DIARY-26 -->

**Independent Test**: Tocar no dia 02/12, ver "Treino A", o supino com "Carga registrada: 40-45kg", um exercício com o nome e o músculo trabalhado, o bloco de FC e "Abrir treino" levando a `training/2026-12-02`.

---

### P2: Progressão por ciclo

**User Story**: Como aluno, quero ver por ciclo quantos treinos concluí e como minha carga evoluiu em cada exercício, para saber se estou progredindo.

**Why P2**: Valor alto, mas depende de `scheduled_dates` (deploy do backend) e custa mais chamadas.

**Acceptance Criteria**:

1. The system SHALL oferecer na aba Diário a alternância "Calendário" e "Progressão".  <!-- DIARY-27 -->
2. WHEN o aluno abre "Progressão" e `cycle-trainings` traz `scheduled_dates` THEN the system SHALL listar cada ciclo ativo com nome e período `dd/mm/aaaa a dd/mm/aaaa` e, por treino, "<nome> — <C> de <A> concluídos", onde C conta as datas concluídas (DIARY-40) e A é `scheduled_count`.  <!-- DIARY-28 -->
3. IF `cycle-trainings` não traz `scheduled_dates` com `completed` THEN the system SHALL exibir "Disponível depois da atualização do servidor." no lugar da lista, sem erro.  <!-- DIARY-29 -->
4. IF não há ciclo ativo THEN the system SHALL exibir "Nenhum ciclo ativo."; IF um treino do ciclo não tem nenhuma data com exercício registrado THEN SHALL exibir "Nenhuma carga registrada neste ciclo ainda." nesse treino (a regra é por treino, não pelo ciclo inteiro).  <!-- DIARY-30 -->
5. WHEN o aluno toca em um treino com datas que têm exercício registrado THEN the system SHALL carregar apenas essas datas, no máximo 3 de cada vez, e exibir por exercício, na ordem do treino, as sessões da mais antiga à mais recente como "dd/mm — <actual_weight>".  Exibição substituída por `progression-summary` (2026-12-07). <!-- DIARY-31 -->
6. WHEN há duas sessões consecutivas com número em `actual_weight` THEN the system SHALL exibir a variação do maior valor de uma para a outra como "+2,5 kg", "−5 kg" ou "igual", com vírgula decimal; sem número SHALL exibir "Peso corporal" e nenhuma variação.  Substituída por `progression-summary` (2026-12-07). <!-- DIARY-32 -->
7. IF algumas sessões falham ao carregar THEN the system SHALL manter as carregadas, exibir "Não foi possível carregar N sessões." e o botão "Tentar de novo" que repete somente as que falharam.  <!-- DIARY-33 -->
8. WHILE as sessões carregam the system SHALL exibir o indicador de carregamento e "Carregando sessão X de Y".  <!-- DIARY-34 -->

**Independent Test**: Com um ciclo de 3 treinos agendados e 2 concluídos, ver "Treino A — 2 de 3 concluídos", abrir e ver o supino "02/12 — 40kg", "09/12 — 42,5kg", variação "+2,5 kg".

---

### P2: Leitura offline do diário

**User Story**: Como aluno, quero consultar o que já abri mesmo sem conexão, para ver meu histórico na academia.

**Why P2**: Segue AD-004; sem isso o diário some na rede ruim.

**Acceptance Criteria**:

1. WHEN uma leitura do diário tem sucesso THEN the system SHALL guardar a resposta para o usuário atual, na chave do mês (`calendar:YYYY-MM`), das execuções (`executions:<schedule_id>`), do dia e dos ciclos.  <!-- DIARY-35 -->
2. IF uma leitura falha por rede ou erro 5xx e há cópia guardada válida THEN the system SHALL exibir a cópia com o selo "Atualizado há <tempo>" e o botão "Tentar de novo".  <!-- DIARY-36 -->
3. IF uma leitura falha por erro 4xx THEN the system SHALL NOT usar a cópia guardada e SHALL exibir o erro da leitura.  <!-- DIARY-37 -->
4. IF uma cópia guardada não passa na validação THEN the system SHALL ignorá-la como se não existisse.  <!-- DIARY-38 -->
5. WHEN outro usuário entra no aparelho THEN the system SHALL NOT exibir nenhuma cópia do usuário anterior (AD-004).  <!-- DIARY-39 -->

**Independent Test**: Abrir dezembro e o dia 02/12 com rede, ligar o modo avião, reabrir e ver os mesmos dados com "Atualizado há 1 min".

---

## Mudança de 2026-12-07: o que é um treino concluído

Pedido do responsável após testar o APK: com 7 de 8 exercícios marcados, o dia aparecia como concluído.

**Acceptance Criteria**:

1. The system SHALL tratar uma data como concluída somente WHEN todos os exercícios do treino foram concluídos: o servidor informa `completed` na data, ou, enquanto houver registros da data esperando envio, o aparelho concluiu tantos exercícios quanto `exercise_count` (DONE-02). A regra vale no calendário, no Início, em Treinos e em Progressão. Um treino só iniciado continua protegido contra remoção.  <!-- DIARY-40 -->

---

## Edge Cases

- IF o mês tem 28, 29, 30 ou 31 dias THEN the system SHALL exibir exatamente esses dias, com as células iniciais vazias até o dia da semana do dia 1.
- IF `days[]` não traz um dia do mês THEN the system SHALL exibir a célula sem marcas.
- IF o fuso do aparelho muda a data de hoje THEN the system SHALL calcular "hoje" pela data local, nunca por UTC (como `localIsoDate`).
- IF `avg_hr` ou `max_hr` é nulo com `has_heart_rate_data` verdadeiro THEN the system SHALL omitir o valor que falta e SHALL NOT exibir "null" nem "NaN".
- IF `actual_weight` tem formato que o app não entende THEN the system SHALL exibi-lo como veio e SHALL NOT calcular variação.
- WHEN o aluno volta do `training/<date>` para o detalhe THEN the system SHALL recarregar o dia, para refletir cargas recém-registradas.

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| DIARY-01 | P1: Calendário do mês | Tasks | Verified |
| DIARY-02 | P1: Calendário do mês | Tasks | Verified |
| DIARY-03 | P1: Calendário do mês | Tasks | Verified |
| DIARY-04 | P1: Calendário do mês | Tasks | Verified |
| DIARY-05 | P1: Calendário do mês | Tasks | Verified |
| DIARY-06 | P1: Calendário do mês | Tasks | Verified |
| DIARY-07 | P1: Calendário do mês | Tasks | Verified |
| DIARY-08 | P1: Calendário do mês | Tasks | Verified |
| DIARY-09 | P1: Calendário do mês | Tasks | Verified |
| DIARY-10 | P1: Calendário do mês | Tasks | Verified |
| DIARY-11 | P1: Calendário do mês | Tasks | Verified |
| DIARY-12 | P1: Calendário do mês | Tasks | Verified |
| DIARY-13 | P1: Calendário do mês | Tasks | Verified |
| DIARY-14 | P1: Detalhe do dia | Tasks | Verified |
| DIARY-15 | P1: Detalhe do dia | Tasks | Verified |
| DIARY-16 | P1: Detalhe do dia | Tasks | Verified |
| DIARY-17 | P1: Detalhe do dia | Tasks | Verified |
| DIARY-18 | P1: Detalhe do dia | Tasks | Verified |
| DIARY-19 | P1: Detalhe do dia | Tasks | Verified |
| DIARY-20 | P1: Detalhe do dia | Tasks | Verified |
| DIARY-21 | P1: Detalhe do dia | Tasks | Verified |
| DIARY-22 | P1: Detalhe do dia | Tasks | Verified |
| DIARY-23 | P1: Detalhe do dia | Tasks | Verified |
| DIARY-24 | P1: Detalhe do dia | Tasks | Verified |
| DIARY-25 | P1: Detalhe do dia | Tasks | Verified |
| DIARY-26 | P1: Detalhe do dia | Tasks | Verified |
| DIARY-27 | P2: Progressão por ciclo | Tasks | Verified |
| DIARY-28 | P2: Progressão por ciclo | Tasks | Verified |
| DIARY-29 | P2: Progressão por ciclo | Tasks | Verified |
| DIARY-30 | P2: Progressão por ciclo | Tasks | Verified |
| DIARY-31 | P2: Progressão por ciclo | Tasks | Verified |
| DIARY-32 | P2: Progressão por ciclo | Tasks | Verified |
| DIARY-33 | P2: Progressão por ciclo | Tasks | Verified |
| DIARY-34 | P2: Progressão por ciclo | Tasks | Verified |
| DIARY-35 | P2: Leitura offline do diário | Tasks | Verified |
| DIARY-36 | P2: Leitura offline do diário | Tasks | Verified |
| DIARY-37 | P2: Leitura offline do diário | Tasks | Verified |
| DIARY-38 | P2: Leitura offline do diário | Tasks | Verified |
| DIARY-39 | P2: Leitura offline do diário | Tasks | Verified |
| DIARY-40 | Mudança: treino concluído | Execute | Implemented (testado pelo responsável no Android: 7 de 8 não conclui, 8 de 8 conclui) |

**Coverage:** 40 total, 39 verified (`validation.md`), DIARY-40 testado no aparelho, com a segunda verificação independente pendente

### Implicit-requirement dimensions

| Dimension | Covered by |
| --------- | ---------- |
| Input validation & bounds | DIARY-03, DIARY-14; edge cases de mês e de campos nulos |
| Failure / partial-failure states | DIARY-12, DIARY-13, DIARY-24, DIARY-25, DIARY-33 |
| Idempotency / retry / duplicate handling | N/A because a feature só lê; o "Tentar de novo" repete leituras sem efeito colateral |
| Auth boundaries & rate limits | DIARY-26, DIARY-39; identidade só pelo token; DIARY-31 limita a 3 chamadas simultâneas |
| Concurrency / ordering | DIARY-04 (troca de mês), DIARY-31 (limite de concorrência) |
| Data lifecycle / expiry | DIARY-35, DIARY-39; cópias sem limite extra (assumption) |
| Observability | DIARY-26; N/A para telemetria: o app não envia telemetria |
| External-dependency failure | DIARY-13, DIARY-29, DIARY-36, DIARY-37 |
| State-transition integrity | DIARY-19 (rascunho do aparelho ainda não confirmado); N/A para o restante: leitura sem transições |

---

## Success Criteria

- [ ] Um aluno com treinos em dezembro vê os dias certos marcados e abre o dia em até 2 toques a partir da aba.
- [ ] Nenhuma carga sugerida aparece como registrada em nenhuma tela do Diário.
- [ ] Com rede desligada, o mês e o dia já abertos aparecem rotulados como guardados e nenhum dado de outro usuário aparece.
- [ ] Nenhuma cor nem texto de zona depende só do `zone_color` do servidor.
