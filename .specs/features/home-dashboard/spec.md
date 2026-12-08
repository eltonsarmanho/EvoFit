# Aba Início (home-dashboard) — Specification

## Problem Statement

A aba Início ainda é um placeholder provisório (saudação e "Sair"). O aluno abre o app querendo saber duas coisas: o que treinar hoje e como está a semana. Hoje ele precisa navegar por Treinos e Diário para descobrir. Esta feature troca o placeholder por um painel com dados reais já disponíveis na API: o treino de hoje (ou o próximo), a frequência da semana, os últimos treinos concluídos e o acesso rápido a cada um, sem novo endpoint e sem regra de negócio duplicada.

## Goals

- [ ] Ao abrir o app o aluno vê, sem navegar, se há treino hoje, se já concluiu e qual é o próximo, e entra na execução com um toque.
- [ ] A semana (domingo a sábado) mostra quantos treinos foram concluídos de quantos estão agendados, com um marcador por dia.
- [ ] Os últimos treinos concluídos abrem o dia no Diário.
- [ ] Funciona offline com a cópia guardada, sempre rotulada como desatualizada (AD-004), e nunca mostra "concluído" sem prova.
- [ ] "Sair" continua disponível na Início até a aba Perfil existir (`profile-devices`).

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Atividades de dispositivos (Polar/Garmin), frequência cardíaca, calorias | Dependem de `health-data/raw-data` (pesado, 90 dias) e pertencem a `evolution` e `profile-devices`. |
| Gráficos e progressão de cargas | Feature `evolution`; o Diário já tem a progressão por treino. |
| Notificações e lembretes de treino | Fora do roadmap do app. |
| Agendar a partir da Início | Agendar exige conexão e tem sua tela em Treinos; a Início leva até lá. |
| Backend novo | Reaproveita `diary/calendar/month`, `diary/calendar/cycle-trainings` e o armazenamento local existentes. |
| Aba Perfil e remoção do "Sair" da Início | Chegam com `profile-devices`. |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Fontes de dados | `getCalendarMonth` (agendado por dia), `cycle-trainings` (`scheduled_dates` com `has_executions`) e as datas concluídas no aparelho (`useDoneDates`); nenhum endpoint novo | O plano manda compor os endpoints existentes; AD-004 e a regra do Diário já definem "concluído" | y |
| "Concluído" | Igual ao Diário (`useDoneDates`, DIARY-40): todos os exercícios concluídos; `null` (servidor sem `completed`) significa que o app não sabe e não afirma conclusão | Consistência (DIARY-06, DIARY-13) e sem afirmação falsa | y |
| Semana | Domingo a sábado do dia local de hoje, como a grade do Diário; pode cruzar dois meses, então carrega o mês de cada ponta | Consistência com o calendário; o mês anterior/seguinte só é pedido quando a semana o cruza | n |
| Atividades de dispositivos na Início | Ficam fora; "últimos treinos" são os treinos de musculação concluídos | Plano lista "últimas atividades"; sem dispositivo muitos alunos teriam bloco vazio, e o dado é de `evolution` | n |
| Atalhos | Não há bloco de atalhos separado: o cartão de hoje já leva à execução ou a Treinos, os últimos treinos levam ao dia do Diário e as abas já cobrem o resto | Evita duplicar a barra de abas; menos telas e menos texto | n |
| Próximo treino | O menor dia futuro (depois de hoje) com treino agendado: o primeiro de `scheduled_dates` de `cycle-trainings` com `date > hoje`, com o nome do treino a que pertence | A data e o nome vêm do servidor, sem recalcular regra de ciclo | y |
| "Sair" | Botão no fim da Início, pelo `useSignOut` existente (portão de saída e apagar dados do usuário) | O Perfil ainda não existe (AUTH-33..35, AUTH-39 seguem valendo) | y |
| Hoje muda à meia-noite | O dia de hoje é recalculado ao focar a aba e quando o app volta ao primeiro plano | Um app aberto de um dia para o outro não pode mostrar o treino de ontem como hoje | y |
| Atualização | Puxar para atualizar (pull to refresh) recarrega o mês, as pontas da semana e `cycle-trainings`; voltar à aba recarrega `cycle-trainings` e o mês de hoje | Mesma regra do Diário ao voltar de um dia | y |
| Cópia guardada | Os mesmos `readThrough` e chaves de armazenamento do Diário (`calendar:YYYY-MM`, `cycle-trainings`); sem chave nova | Nenhum dado novo no aparelho; AD-004 | y |
| Identidade visual | Só tokens de tema, texto em português do Brasil; a cor da zona de FC não é usada | A identidade visual será revista depois | y |

**Open questions:** none - the "n" rows are defaults the owner may change without invalidating the rest.

---

## User Stories

### P1: Saber o que treinar hoje ⭐ MVP

**User Story**: Como aluno, quero abrir o app e ver o treino de hoje (ou o próximo) para começar sem procurar.

**Why P1**: É o motivo de abrir o app; hoje a Início não mostra nada.

**Acceptance Criteria**:

1. The system SHALL decidir o estado do cartão de hoje por uma função pura que devolve `scheduled`, `concluded`, `rest` ou `unknown`, a partir do dia de hoje no calendário do mês, das datas concluídas e do estado da leitura.  <!-- HOME-01 -->
2. WHEN há treino agendado hoje e hoje não está concluído THEN the system SHALL exibir "Treino de hoje", o nome do treino e o botão "Começar treino" (ou "Continuar treino" quando o aparelho já tem exercício concluído hoje) que abre `training/<hoje>`.  <!-- HOME-02 -->
3. WHEN hoje está concluído (`useDoneDates` com a data de hoje) THEN the system SHALL exibir "Treino de hoje concluído" com o nome do treino e o botão "Ver no Diário" que abre `diario/<hoje>`, sem botão de executar.  <!-- HOME-03 -->
4. WHEN não há treino agendado hoje THEN the system SHALL exibir "Hoje é dia de descanso." e, havendo próximo treino, "Próximo treino: {dia da semana, d de mês} · {nome}" e o botão "Ver treinos" que abre a aba Treinos; sem próximo treino exibe só o botão "Ver treinos".  <!-- HOME-04 -->
5. IF o mês de hoje ou `cycle-trainings` ainda carrega (as datas concluídas vêm dos ciclos) THEN the system SHALL exibir um indicador de carregamento no cartão; IF a leitura falhou sem cópia THEN the system SHALL exibir "Não foi possível carregar o treino de hoje." e "Tentar de novo"; em ambos os casos SHALL NOT afirmar descanso, conclusão nem agendamento do dia; IF `cycle-trainings` falhou THEN o cartão e a semana seguem pelo calendário (HOME-06).  <!-- HOME-05 -->
6. IF o servidor não informa `scheduled_dates` (conclusão desconhecida) e há treino hoje THEN the system SHALL exibir o cartão como `scheduled` sem afirmar conclusão, e o botão leva à execução, que já mostra o que foi feito.  <!-- HOME-06 -->

**Independent Test**: Com treino agendado hoje abrir a Início, ver o nome e tocar em "Começar treino" para cair em `training/<hoje>`; concluir e ver "Treino de hoje concluído"; num dia sem agendamento ver "Hoje é dia de descanso." e o próximo treino.

---

### P1: Ver a semana ⭐ MVP

**User Story**: Como aluno, quero ver quantos treinos já fiz esta semana e quais faltam para me manter no ritmo.

**Why P1**: A frequência é o principal sinal de consistência e já está nos dados do calendário.

**Acceptance Criteria**:

1. The system SHALL calcular a semana (domingo a sábado) do dia local de hoje por uma função pura, com os sete dias `YYYY-MM-DD`, atravessando virada de mês e de ano e mudança de horário.  <!-- HOME-07 -->
2. The system SHALL exibir "Semana" com "{concluídos} de {agendados} treinos" (no singular: "0 de 1 treino", "1 treino agendado"; um dia concluído conta como agendado) e sete marcadores (D S T Q Q S S) na ordem da semana, cada um com estado `concluído`, `agendado`, `incompleto` (no passado, com só parte dos exercícios), `perdido` (agendado, no passado e sem nada registrado), `hoje` e `livre`, com rótulo de acessibilidade por dia ("domingo, 6 de dezembro: treino concluído"). Concluído é um círculo verde com o risco de marcado, o círculo azul significa treino agendado, e hoje é indicado somente pelo texto em negrito (mudança pedida pelo responsável em 2026-12-08).  <!-- HOME-08 -->
3. IF a conclusão é desconhecida (HOME-06) THEN the system SHALL exibir "{agendados} treinos agendados" e os marcadores `agendado`/`livre`, sem `concluído`, `incompleto` nem `perdido`.  <!-- HOME-09 -->
4. WHEN a semana cruza dois meses THEN the system SHALL ler o calendário dos dois; IF um deles, ou `cycle-trainings`, ainda não chegou THEN the system SHALL exibir o carregamento do bloco, e IF falhou sem cópia THEN the system SHALL exibir "Não foi possível carregar a semana." com "Tentar de novo".  <!-- HOME-10 -->
5. IF nenhum dia da semana tem treino agendado THEN the system SHALL exibir "Nenhum treino agendado esta semana." em vez de "0 de 0".  <!-- HOME-11 -->

**Independent Test**: Numa quarta com um treino concluído na segunda e outro agendado na sexta ver "1 de 2 treinos", o marcador de segunda concluído, o de quarta como hoje e o de sexta agendado.

---

### P2: Retomar o histórico recente

**User Story**: Como aluno, quero ver meus últimos treinos para conferir o que fiz e abrir os detalhes.

**Why P2**: Fecha o ciclo "o que fiz" sem trocar de aba; o painel já é útil sem ele.

**Acceptance Criteria**:

1. The system SHALL listar, por uma função pura, até três treinos concluídos mais recentes (data decrescente, hoje incluído, datas futuras nunca) a partir das datas concluídas, com o nome do treino de `scheduled_dates` e "Treino" quando o nome não existe (concluído só no aparelho).  <!-- HOME-12 -->
2. The system SHALL exibir cada item com o dia da semana e a data ("sexta-feira, 4 de dezembro") e o nome, e SHALL abrir `diario/<data>` ao tocar; IF não há treino concluído THEN the system SHALL exibir "Nenhum treino concluído ainda." ; IF a conclusão é desconhecida THEN the system SHALL ocultar o bloco.  <!-- HOME-13 -->

**Independent Test**: Com três treinos concluídos ver os três em ordem decrescente e abrir o do meio no Diário.

---

### P1: Estado, offline e atualização ⭐ MVP

**User Story**: Como aluno na academia sem sinal, quero que a Início continue útil e diga quando os dados estão velhos.

**Why P1**: A regra do app é nunca mostrar dado velho como novo (AD-004) e nunca falhar em silêncio.

**Acceptance Criteria**:

1. WHILE a leitura do mês de hoje, do outro mês da semana ou de `cycle-trainings` vem da cópia guardada THEN the system SHALL exibir uma vez "Atualizado há {tempo}" e "Tentar de novo" no topo, e SHALL exibir o `OfflineBanner` enquanto não há conexão.  <!-- HOME-14 -->
2. WHEN o aluno puxa a lista para atualizar THEN the system SHALL recarregar o mês de hoje, o mês das pontas da semana e `cycle-trainings`, e SHALL encerrar o indicador ao terminar, com sucesso ou falha.  <!-- HOME-15 -->
3. WHEN a aba Início volta ao foco THEN the system SHALL recarregar `cycle-trainings` e o mês de hoje, e WHEN o app volta ao primeiro plano ou o foco chega em outro dia THEN the system SHALL recalcular o dia de hoje e a semana.  <!-- HOME-16 -->
4. The system SHALL manter a saudação "Olá, {nome}!" no topo, e o botão "Sair" SHALL ficar na aba Perfil, com o mesmo portão de saída (alterado por PROF-07 em 2026-12-07).  <!-- HOME-17 -->
5. The system SHALL usar só tokens de tema, texto em português do Brasil, alvos de toque de pelo menos 44 pt e `accessibilityRole` adequado (`button` nas ações, `header` nos títulos dos blocos), sem token, carga ou senha em logs, chaves de query ou parâmetros de rota.  <!-- HOME-18 -->
6. The system SHALL NOT chamar `exercises/{date}` nem `exercise-executions` a partir da Início: o aquecimento do treino de hoje (`useTrainingSync`) continua sendo feito só pelo layout das abas.  <!-- HOME-19 -->

**Independent Test**: Em modo avião abrir a Início com cópia: ver "Atualizado há …" e o banner; reativar a rede, puxar para atualizar e ver o rótulo sumir.

---

### P1: Saber quem é o professor ⭐ MVP

**User Story**: As a aluno, I want ver o nome do meu professor na Início so that eu saiba quem acompanha meu treino.

**Acceptance Criteria**:

1. WHERE o servidor informa o professor responsável pelo aluno the system SHALL exibir na Início, abaixo da saudação, "Professor responsável: <nome>", e SHALL NOT exibir a linha quando não houver nome.  <!-- HOME-20 -->

**Independent Test**: entrar com um aluno que tem professor e ver o nome na Início.

---

### P2: Puxar traz os treinos do relógio

**User Story**: As a aluno, I want que puxar a Início busque meus treinos do relógio so that eu não precise abrir a tela dele.

**Acceptance Criteria**:

1. WHEN o aluno puxa a Início com um relógio conectado e internet THEN the system SHALL sincronizar Garmin e Polar sem esperar o intervalo de uma hora e sem segurar o indicador de atualização.  <!-- HOME-21 -->

**Independent Test**: treinar com o relógio, puxar a Início e ver o treino na Evolução.

---

## Edge Cases

- WHEN o app fica aberto de um dia para o outro THEN the system SHALL mostrar o novo dia ao voltar ao primeiro plano (HOME-16).
- IF hoje está agendado e o aparelho concluiu todos os exercícios ainda não enviados THEN the system SHALL mostrar `concluded`, e IF só parte deles foi concluída THEN SHALL oferecer "Continuar treino" (DIARY-40).
- IF `cycle-trainings` falhou mas o calendário carregou THEN the system SHALL mostrar o treino de hoje pelo calendário como `scheduled` sem afirmar conclusão, e omitir próximo treino e últimos treinos (HOME-06, HOME-13).
- IF o aluno não tem ciclo ativo (`cycle-trainings` vazio) e não há treino hoje THEN the system SHALL mostrar "Hoje é dia de descanso." sem próximo treino e o botão "Ver treinos".
- IF dois treinos estão agendados no mesmo dia (entradas repetidas em `scheduled_dates`) THEN the system SHALL contar um dia, nunca dois, e usar o primeiro nome.
- IF a leitura de um mês entrega dias com data fora do mês pedido THEN the system SHALL ignorá-los (a semana filtra por data exata).

## Implicit-requirement dimensions (closure sweep)

| Dimension | Coverage |
| --------- | -------- |
| Input validation & bounds | Datas calculadas localmente (HOME-07); respostas já validadas por Zod nos endpoints; datas fora do mês ignoradas |
| Failure / partial-failure states | HOME-05, HOME-10, edge case de `cycle-trainings` falho |
| Idempotency / retry / duplicate handling | HOME-15 (puxar várias vezes); contagem por dia, sem duplicar |
| Auth boundaries & rate limits | N/A because o backend deriva o aluno do token e a Início só lê |
| Concurrency / ordering | HOME-16 (virada de dia); a chave de query carrega o mês, então resposta atrasada não troca o mês exibido (DIARY-04) |
| Data lifecycle / expiry | HOME-14 (cópia rotulada); nenhuma chave nova no aparelho |
| Observability | HOME-18; o app não tem telemetria |
| External-dependency failure | HOME-05, HOME-14 |
| State-transition integrity | HOME-01 a HOME-04, HOME-06 (agendado, concluído, descanso, desconhecido; nunca "concluído" sem prova) |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| HOME-01 | P1: Treino de hoje | Specify | Verified |
| HOME-02 | P1: Treino de hoje | Specify | Verified |
| HOME-03 | P1: Treino de hoje | Specify | Verified |
| HOME-04 | P1: Treino de hoje | Specify | Verified |
| HOME-05 | P1: Treino de hoje | Specify | Verified |
| HOME-06 | P1: Treino de hoje | Specify | Verified |
| HOME-07 | P1: Semana | Specify | Verified |
| HOME-08 | P1: Semana | Specify | Verified |
| HOME-09 | P1: Semana | Specify | Verified |
| HOME-10 | P1: Semana | Specify | Verified |
| HOME-11 | P1: Semana | Specify | Verified |
| HOME-12 | P2: Histórico recente | Specify | Verified |
| HOME-13 | P2: Histórico recente | Specify | Verified |
| HOME-14 | P1: Estado, offline e atualização | Specify | Verified |
| HOME-15 | P1: Estado, offline e atualização | Specify | Verified |
| HOME-16 | P1: Estado, offline e atualização | Specify | Verified |
| HOME-17 | P1: Estado, offline e atualização | Specify | Verified |
| HOME-18 | P1: Estado, offline e atualização | Specify | Verified |
| HOME-19 | P1: Estado, offline e atualização | Specify | Verified |
| HOME-20 | P1: Saber quem é o professor | - | Implemented |
| HOME-21 | P2: Puxar traz os treinos | - | Implemented |

**Coverage:** 21 total, 19 mapped to tasks (T1-T9) and verified (`validation.md`). HOME-20 and HOME-21 are verified in `hardening/validation.md`. HOME-20, pedida depois, vem do campo `trainer_name` de `GET /users/profile` (servidor publicado necessário).
