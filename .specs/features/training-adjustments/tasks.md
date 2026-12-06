# Ajustes de Treino (training-adjustments) — Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, adequacy review, Verifier, discrimination sensor).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/training-adjustments/design.md`
**Spec**: `.specs/features/training-adjustments/spec.md`
**Status**: Approved

---

## Test Coverage Matrix

> Generated from codebase, project guidelines and spec - confirm before Execute. Guidelines found: `CLAUDE.md` ("Run typecheck, lint and tests before declaring a task done"; tests in `tests/`; `@/` maps to `src/`), `AGENTS.md` (check Expo SDK 58 docs before using an API from memory), `jest.config.js` (preset `jest-expo`, `testMatch: tests/**/*.test.ts?(x)`, no coverage threshold), `package.json` scripts, and for the backend `tests/exercise_history/harness.py` (unittest style run by pytest). The 1139 existing tests of the app are the floor and the style reference (fake Axios adapter, `renderRouter`, `sql.js` behind `LocalDb`, captured console).

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Backend, rotas de `diary` (repositório privado) | unit | 1:1 to UNSCH-01 and UNSCH-02: 409 with and without executions, 404, list order, `has_executions`, legacy schedules | `../DashboardMonitoramentoTreinos/tests/exercise_history/*.py` | `cd ../DashboardMonitoramentoTreinos && venv/bin/python -m pytest tests/exercise_history -q` |
| Endpoints e esquemas (`services/endpoints/diary.ts`) | unit | Request shape, schema accept and reject, status mapping; fake Axios adapter | `tests/api/diary-endpoints.test.ts` | `npx jest tests/api` |
| Repositórios (`services/local-store`) | unit | Key query paths against real SQL (`sql.js`); user scoping on every function | `tests/local-store/*.test.ts` | `npx jest tests/local-store` |
| Domínio puro (`features/training/domain`) | unit | All branches; 1:1 to spec ACs; every listed edge case | `tests/training/*.test.ts` | `npx jest tests/training` |
| Hooks (`use-*`) | unit | All branches and every error mapping of the spec; via `renderHook` | `tests/training/*.test.tsx` | `npx jest tests/training` |
| Componentes (`features/training/components`) | component | Rendered text, accessibility props, interaction per AC; no hard-coded colors | `tests/training/*.test.tsx` | `npx jest tests/training` |
| Rotas (`src/app/**`) | integration | `renderRouter` with the real route files, happy path plus each listed state and error | `tests/routes/*.test.tsx` | `npx jest tests/routes` |
| Cross-cutting (jornadas) | integration | Whole flows with `sql.js`, fake adapter and captured console | `tests/integration/*.test.ts(x)` | `npx jest tests/integration` |
| Tipos, docs, config, dependências | none | - (build gate only) | - | build gate only |

New dependency: `react-native-webview` (T11), installed with `npx expo install`. Its jest mock is global (T12). Security- and state-critical tests (the 409 guard, the local concluded check, the embed navigation allow-list) must fail against a deliberate mutation; the Verifier's discrimination sensor checks them.

## Gate Check Commands

> Generated from `package.json`, `jest.config.js` and the backend `venv` - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After tasks with unit/component tests | `npx jest <task test files> && npm run typecheck && npx eslint <files created or changed by the task>` (backend tasks: `cd ../DashboardMonitoramentoTreinos && venv/bin/python -m pytest tests/exercise_history -q`, then the whole backend suite `venv/bin/python -m pytest tests -q`) |
| Full | After route and integration tasks and phase ends | `npm run typecheck && npm run lint && npm test` |
| Build | After the last task of the feature and tasks without tests | `npm run typecheck && npm run lint && npm test && npx expo-doctor` |

Global rules: `npm test` (the whole suite) stays green at the end of every task and a task never deletes or weakens an existing test (T15 updates only the cases whose expected behavior the spec replaced). T1 and T2 commit in the backend repository, locally and without push (AD-005, CLAUDE.md). A deploy of the backend needs the owner's explicit go-ahead and is not a task here.

---

## Execution Plan

Phases run in order; tasks inside a phase run in order. Each diagram starts with the last task of the previous phase to show the cross-phase link.

### Phase 1: Backend (repositório privado)

```
T1 → T2
```

### Phase 2: Dados do app

```
T2 → T3 → T4 → T5 → T6 → T7
```

### Phase 3: Remover agendamento na tela

```
T7 → T8 → T9 → T10
```

### Phase 4: Base do vídeo

```
T10 → T11 → T12 → T13
```

### Phase 5: Vídeo no exercício

```
T13 → T14 → T15 → T16 → T17
```

### Phase 6: Fechamento

```
T17 → T18 → T19
```

---

## Task Breakdown

### T1: Guarda do DELETE de agendamento

**What**: Fazer `DELETE /diary/calendar/schedule/{date}` devolver 409 e não apagar nada quando o agendamento tem execuções.
**Where**: `../DashboardMonitoramentoTreinos/api/routes/diary.py`
**Depends on**: None
**Reuses**: consulta `ExerciseExecution.schedule_id` e o 409 do `POST /calendar/schedule` na mesma rota
**Requirement**: UNSCH-01
**Test file**: ../DashboardMonitoramentoTreinos/tests/exercise_history/test_unschedule_guard.py

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Com execuções registradas: 409, mensagem "Já existem cargas registradas para o treino desta data. Remova os registros antes de desagendar.", agendamento e execuções continuam no banco
- [x] Sem execuções: 200 e o agendamento é apagado; sem agendamento: 404 como antes
- [x] Gate: `cd ../DashboardMonitoramentoTreinos && venv/bin/python -m pytest tests/exercise_history -q`
- [x] A suíte inteira do backend segue verde: `cd ../DashboardMonitoramentoTreinos && venv/bin/python -m pytest tests -q`
- [x] Commit feito no repositório do backend, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `fix(diary): refuse to unschedule a day with registered loads`
**Status**: Done

---

### T2: Datas agendadas em cycle-trainings

**What**: Acrescentar `scheduled_dates: [{date, has_executions}]` a cada treino de `GET /diary/calendar/cycle-trainings`.
**Where**: `../DashboardMonitoramentoTreinos/api/routes/diary.py`
**Depends on**: T1
**Reuses**: o filtro de `scheduled_count` (ciclo igual ou legado dentro do período)
**Requirement**: UNSCH-02
**Test file**: ../DashboardMonitoramentoTreinos/tests/exercise_history/test_cycle_trainings_dates.py

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Cada treino traz `scheduled_dates` em ordem crescente de data, com os mesmos agendamentos de `scheduled_count`
- [x] `has_executions` é verdadeiro só quando o agendamento tem execuções; agendamento legado sem `cycle_id` dentro do período entra na lista
- [x] Os campos existentes e `scheduled_count` não mudam (o tamanho da lista é igual a `scheduled_count`)
- [x] Gate: `cd ../DashboardMonitoramentoTreinos && venv/bin/python -m pytest tests/exercise_history -q`
- [x] A suíte inteira do backend segue verde: `cd ../DashboardMonitoramentoTreinos && venv/bin/python -m pytest tests -q`
- [x] Commit feito no repositório do backend, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(diary): list the scheduled dates of each cycle training`
**Status**: Done

---

### T3: Endpoint de desagendar e esquema das datas

**What**: Acrescentar `scheduled_dates` opcional ao esquema de `cycle-trainings` e criar `unscheduleTraining(date)`.
**Where**: `src/services/endpoints/diary.ts`
**Depends on**: T2
**Reuses**: `apiClient`, `parse`, o molde de `scheduleTraining`
**Requirement**: UNSCH-02, UNSCH-07, UNSCH-14
**Test file**: tests/api/diary-endpoints.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `unscheduleTraining('2026-12-07')` envia `DELETE /diary/calendar/schedule/2026-12-07` uma vez; data fora de `YYYY-MM-DD` falha sem chamar a API
- [x] 409 e 404 chegam como `AppApiError('http')` com o status (AD-003)
- [x] O esquema aceita a resposta com e sem `scheduled_dates` e rejeita `scheduled_dates` malformado
- [x] Gate: `npx jest tests/api/diary-endpoints.test.ts && npm run typecheck`
- [x] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add the unschedule endpoint`
**Status**: Done

---

### T4: Consultas de rascunho por data

**What**: Criar `concludedDraftDates` e `deleteUnconcludedDraftsOnDate` no repositório de rascunhos.
**Where**: `src/services/local-store/drafts-repo.ts`
**Depends on**: T3
**Reuses**: `LocalDb` e as consultas parametrizadas existentes
**Requirement**: UNSCH-05, UNSCH-08
**Test file**: tests/local-store/drafts-repo.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `concludedDraftDates(db, userId)` devolve as datas distintas com `concluded_version > 0`, só do usuário informado
- [x] `deleteUnconcludedDraftsOnDate(db, userId, date)` apaga só os rascunhos da data com `concluded_version = 0` e nunca os concluídos nem os de outra data ou usuário
- [x] Gate: `npx jest tests/local-store/drafts-repo.test.ts && npm run typecheck`
- [x] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): query and clear drafts by date`
**Status**: Done

---

### T5: Apagar resposta guardada

**What**: Criar `deleteResponse(db, userId, key)` no repositório de respostas guardadas.
**Where**: `src/services/local-store/response-cache-repo.ts`
**Depends on**: T4
**Reuses**: `putResponse`, `getResponse`
**Requirement**: UNSCH-08
**Test file**: tests/local-store/response-cache-repo.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Apaga só a chave do usuário informado; a mesma chave de outro usuário e outras chaves continuam
- [x] Apagar uma chave inexistente não falha
- [x] Gate: `npx jest tests/local-store/response-cache-repo.test.ts && npm run typecheck`
- [x] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): delete a stored response`
**Status**: Done

---

### T6: Datas concluídas no aparelho

**What**: Criar `useLocalConcludedDates()` que devolve o conjunto de datas com exercício concluído no aparelho.
**Where**: `src/features/training/use-local-concluded-dates.ts`
**Depends on**: T5
**Reuses**: `concludedDraftDates`, `getLocalDb`, `getOutbox().subscribe`, `sessionManager`
**Requirement**: UNSCH-04, UNSCH-05
**Test file**: tests/training/use-local-concluded-dates.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Devolve as datas dos rascunhos concluídos do usuário atual e atualiza quando o outbox notifica
- [x] Falha de leitura do SQLite devolve conjunto vazio sem lançar erro (o servidor ainda protege com 409)
- [x] Gate: `npx jest tests/training/use-local-concluded-dates.test.tsx && npm run typecheck`
- [x] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): read the locally concluded dates`
**Status**: Done

---

### T7: Hook de desagendar

**What**: Criar `useUnscheduleTraining()` com offline, guarda de toque duplo, checagem local, limpeza e invalidação.
**Where**: `src/features/training/use-unschedule.ts`
**Depends on**: T6
**Reuses**: `useScheduleTraining` (molde), `unscheduleTraining`, `deleteUnconcludedDraftsOnDate`, `deleteResponse`, `isOnline`
**Requirement**: UNSCH-07, UNSCH-08, UNSCH-09, UNSCH-10, UNSCH-11, UNSCH-12, UNSCH-13
**Test file**: tests/training/use-unschedule.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Offline devolve `offline` com "Remover precisa de internet." sem chamar a API (UNSCH-09)
- [x] Data já concluída no aparelho devolve `conflict` sem chamar a API; 409 devolve `conflict` com "Este treino já tem cargas registradas e não pode ser desagendado." (UNSCH-10)
- [x] 404 devolve `gone` com "Este dia já não tem treino agendado."; rede, tempo esgotado e 5xx devolvem `error` com "Não foi possível remover o agendamento. Tente de novo." (UNSCH-11, UNSCH-12)
- [x] 2xx apaga os rascunhos não concluídos e a resposta `exercises:<date>` do usuário, remove a consulta `['exercises', date]` e invalida `cycle-trainings` e `available` (UNSCH-08); falha ao limpar o SQLite não desfaz o sucesso
- [x] Toque repetido durante a chamada devolve `busy` e faz uma só chamada (UNSCH-13)
- [x] Gate: `npx jest tests/training/use-unschedule.test.tsx && npm run typecheck`
- [x] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add the unschedule hook`
**Status**: Done

---

### T8: Lista de datas agendadas

**What**: Criar o componente `ScheduledDates` com uma linha por data, "Remover agendamento" ou "Treino concluído".
**Where**: `src/features/training/components/scheduled-dates.tsx`
**Depends on**: T7
**Reuses**: `formatBrDate`, `Button`, tema, padrão de `day-picker.tsx`
**Requirement**: UNSCH-03, UNSCH-04, UNSCH-05, UNSCH-14
**Test file**: tests/training/scheduled-dates.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Cada data aparece como "Agendado para dd/mm/aaaa"; sem `dates`, ou lista vazia, não renderiza nada (UNSCH-03, UNSCH-14)
- [x] Data sem cargas no servidor nem no aparelho mostra o botão "Remover agendamento"; com `has_executions` ou concluída no aparelho mostra "Treino concluído" e nenhum botão (UNSCH-04, UNSCH-05)
- [x] A data em remoção tem o botão desabilitado; o botão tem papel e rótulo acessíveis e alvo de toque de pelo menos 44 pontos
- [x] Nenhuma cor fixa no componente
- [x] Gate: `npx jest tests/training/scheduled-dates.test.tsx && npm run typecheck && npx eslint src/features/training/components/scheduled-dates.tsx`
- [x] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): add the scheduled dates list`
**Status**: Done

---

### T9: Remoção no detalhe do treino

**What**: Ligar `ScheduledDates`, a confirmação e `useUnscheduleTraining` ao `TrainingDetail`.
**Where**: `src/features/training/components/training-detail.tsx`
**Depends on**: T8
**Reuses**: `ScheduledDates`, `useUnscheduleTraining`, `useLocalConcludedDates`, `Alert.alert` (padrão de `use-sign-out.ts`)
**Requirement**: UNSCH-06, UNSCH-07, UNSCH-08, UNSCH-09, UNSCH-10, UNSCH-11, UNSCH-12, UNSCH-13
**Test file**: tests/training/training-detail.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Tocar em "Remover agendamento" abre `Alert.alert` "Remover agendamento?" com "O treino de dd/mm/aaaa deixa de estar agendado." e os botões "Cancelar" e "Remover"; Cancelar não chama o hook (UNSCH-06)
- [x] Confirmar chama o hook uma vez com a data; sucesso mostra "Agendamento removido." e as falhas mostram a mensagem do hook (UNSCH-07, UNSCH-08, UNSCH-10..12)
- [x] Durante a remoção o botão da data fica desabilitado (UNSCH-13) e as datas ficam ocultas sem `scheduled_dates`
- [x] Os testes existentes do detalhe (metadados e agendar) seguem passando sem edição
- [x] Gate: `npx jest tests/training/training-detail.test.tsx && npm run typecheck && npx eslint src/features/training/components/training-detail.tsx`
- [x] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): remove a schedule from the training detail`
**Status**: Done

---

### T10: Remover agendamento na rota do detalhe

**What**: Cobrir a rota do detalhe com a remoção de ponta a ponta, usando o banco `sql.js` e o adaptador falso.
**Where**: `tests/routes/treinos-detail.test.tsx`
**Depends on**: T9
**Reuses**: `renderRouter`, adaptador falso, `tests/support/sqlite-db.ts`
**Requirement**: UNSCH-03, UNSCH-04, UNSCH-05, UNSCH-08, UNSCH-10, UNSCH-14
**Test file**: tests/routes/treinos-detail.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Treino com duas datas, uma sem cargas e uma com `has_executions`: só a primeira tem botão; confirmar remove a linha depois de recarregar a lista
- [x] 409 mostra a mensagem e a linha passa a "Treino concluído"; resposta sem `scheduled_dates` não mostra a lista nem o botão
- [x] Gate: `npm run typecheck && npm run lint && npm test`
- [x] `npm test` stays green with no test deleted or weakened

**Tests**: integration
**Gate**: full
**Commit**: `test(training): cover removing a schedule on the detail route`
**Status**: Done

---

### T11: Dependência do player

**What**: Instalar `react-native-webview` na versão do SDK 58.
**Where**: `package.json`
**Depends on**: T10
**Reuses**: `npx expo install` (resolve a versão compatível)
**Requirement**: VID-02
**Test file**: none (build gate only)

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `npx expo install react-native-webview` instalou a versão listada em `bundledNativeModules.json` do SDK 58 (14.0.1)
- [x] `package.json` e `package-lock.json` mudam só por essa dependência
- [x] Gate: `npm run typecheck && npm run lint && npm test && npx expo-doctor`
- [x] `npm test` stays green with no test deleted or weakened

**Tests**: none
**Gate**: build
**Commit**: `chore(training): add react-native-webview`
**Status**: Done

---

### T12: Mock global do WebView nos testes

**What**: Criar o mock de `react-native-webview` para o jest e registrá-lo em `jest.config.js`.
**Where**: `tests/setup-webview.js`
**Depends on**: T11
**Reuses**: o padrão de `tests/setup-netinfo.js`
**Requirement**: VID-02
**Test file**: tests/training/webview-mock.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] O mock renderiza um `View` com `testID` e expõe as props recebidas (`source`, `onShouldStartLoadWithRequest`, `onError`, `onHttpError`) para os testes
- [x] `jest.config.js` registra o arquivo e nenhum teste existente quebra
- [x] Gate: `npx jest tests/training/webview-mock.test.tsx && npm run typecheck`
- [x] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `test(training): mock the webview in jest`
**Status**: Done

---

### T13: Classificar endereços de vídeo

**What**: Criar `classifyVideoUrl` e `isAllowedEmbedNavigation` em `domain/video.ts`.
**Where**: `src/features/training/domain/video.ts`
**Depends on**: T12
**Reuses**: a extração de ID da web (`VideoReference.tsx`), reescrita com testes
**Requirement**: VID-01, VID-08, VID-09, VID-10
**Test file**: tests/training/video.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Reconhece `youtu.be/<id>`, `youtube.com/watch?v=<id>`, `www.` e `m.`, `/shorts/`, `/embed/`, `/live/`, `/v/` e `youtube-nocookie.com`, devolvendo `kind: 'youtube'` com `embedUrl` `https://www.youtube-nocookie.com/embed/<id>`
- [x] ID que não casa `^[A-Za-z0-9_-]{11}$` e hosts que não são do YouTube viram `external`; endereço sem `https` devolve `null`; entrada vazia ou inválida devolve `null` sem lançar erro
- [x] `isAllowedEmbedNavigation(url, id)` aceita só o embed daquele ID e `about:blank`; recusa outro ID, outro host, `http` e `javascript:`
- [x] Gate: `npx jest tests/training/video.test.ts && npm run typecheck && npx eslint src/features/training/domain/video.ts`
- [x] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): classify video links`
**Status**: Done

---

### T14: Player embutido

**What**: Criar o componente `VideoPlayer` com `WebView` restrito ao embed do YouTube.
**Where**: `src/features/training/components/video-player.tsx`
**Depends on**: T13
**Reuses**: `isAllowedEmbedNavigation`, tema, mock do WebView
**Requirement**: VID-02, VID-07, VID-10
**Test file**: tests/training/video-player.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Carrega `https://www.youtube-nocookie.com/embed/<id>` com `originWhitelist` apenas `https`, JavaScript ligado, `allowsFullscreenVideo`, `mediaPlaybackRequiresUserAction` e `setSupportMultipleWindows` desligado
- [x] `onShouldStartLoadWithRequest` devolve verdadeiro só para o embed do ID e `about:blank` (VID-10)
- [x] `onError` e `onHttpError` chamam `onFailure` (VID-07); o player tem proporção 16:9 e rótulo de acessibilidade
- [x] Gate: `npx jest tests/training/video-player.test.tsx && npm run typecheck && npx eslint src/features/training/components/video-player.tsx`
- [x] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): add the embedded video player`
**Status**: Done

---

### T15: Botões e estado do vídeo

**What**: Reescrever `VideoLinks` com abrir, fechar, substituir, offline, falha e link externo.
**Where**: `src/features/training/components/video-links.tsx`
**Depends on**: T14
**Reuses**: `classifyVideoUrl`, `VideoPlayer`, `isOnline`, `expo-web-browser`
**Requirement**: VID-01, VID-02, VID-03, VID-05, VID-06, VID-07, VID-08, VID-09
**Test file**: tests/training/video-links.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Um botão "Ver vídeo" por endereço de YouTube e "Abrir vídeo" por `https` que não é do YouTube; endereço sem `https` não gera botão (VID-01, VID-08, VID-09)
- [x] Online, "Ver vídeo" mostra o player e o rótulo vira "Fechar vídeo"; tocar de novo remove o player (VID-02, VID-03); abrir outro endereço substitui o player (VID-05)
- [x] Offline mostra "Vídeo precisa de internet." e não monta o player (VID-06)
- [x] Falha do player mostra "Não foi possível carregar o vídeo." e "Abrir vídeo", que abre o navegador do sistema (VID-07); `active = false` desmonta o player
- [x] Os testes de links de vídeo que já existem seguem passando; os que descreviam abrir o YouTube para endereços de YouTube são atualizados à spec nova na mesma tarefa, sem apagar casos de `https` comum e de `http`
- [x] Gate: `npx jest tests/training/video-links.test.tsx && npm run typecheck && npx eslint src/features/training/components/video-links.tsx`
- [x] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): show the video inside the exercise`
**Status**: Done

---

### T16: Vídeo acima das cargas no cartão

**What**: Passar `active` ao `VideoLinks` e posicionar os vídeos antes de `LoadEntry` no `ExerciseCard`.
**Where**: `src/features/training/components/exercise-card.tsx`
**Depends on**: T15
**Reuses**: `VideoLinks`, o layout atual do cartão
**Requirement**: VID-02, VID-04, VID-11
**Test file**: tests/training/exercise-card.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Com vídeo aberto, o player aparece antes das entradas de carga no cartão (VID-02)
- [x] Abrir e fechar o vídeo mantém as cargas digitadas e as séries marcadas (VID-11)
- [x] `active={false}` fecha o vídeo aberto (VID-04); `active` ausente vale `true`
- [x] Os testes existentes do cartão seguem passando sem edição
- [x] Gate: `npx jest tests/training/exercise-card.test.tsx && npm run typecheck && npx eslint src/features/training/components/exercise-card.tsx`
- [x] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): place the video above the loads`
**Status**: Done

---

### T17: Cartão ativo na rota de execução

**What**: Passar `active={position === current}` ao `ExerciseCard` na rota `training/[date]`.
**Where**: `src/app/training/[date].tsx`
**Depends on**: T16
**Reuses**: `current` e o `FlatList` paginado
**Requirement**: VID-04
**Test file**: tests/routes/training-route.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Com o vídeo aberto no exercício 1, ir para o exercício 2 desmonta o player (VID-04)
- [x] Sair da tela desmonta o player; os testes existentes da rota seguem passando sem edição
- [x] Gate: `npm run typecheck && npm run lint && npm test`
- [x] `npm test` stays green with no test deleted or weakened

**Tests**: integration
**Gate**: full
**Commit**: `feat(training): close the video when the exercise changes`
**Status**: Done

---

### T18: Jornadas dos ajustes

**What**: Cobrir de ponta a ponta remover agendamento e ver vídeo, incluindo higiene dos logs.
**Where**: `tests/integration/training-adjustments.test.tsx`
**Depends on**: T17
**Reuses**: `tests/support/*`, adaptador falso, captura de console de `training-hygiene.test.ts`
**Requirement**: UNSCH-05, UNSCH-08, UNSCH-10, VID-11
**Test file**: tests/integration/training-adjustments.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Agendar, remover e ver a data sumir da lista e o treino do dia sumir da lista de treinos (botão "Executar")
- [x] Concluir um exercício do dia esconde o botão "Remover agendamento" dessa data mesmo antes do envio
- [x] Remover descarta rascunhos não concluídos da data e mantém os concluídos de outra data
- [x] Abrir o vídeo, mudar uma carga e fechar o vídeo mantém a carga
- [x] Nenhuma saída de console contém token, senha nem o endereço do vídeo durante essas jornadas
- [x] Gate: `npm run typecheck && npm run lint && npm test`
- [x] `npm test` stays green with no test deleted or weakened

**Tests**: integration
**Gate**: full
**Commit**: `test(training): cover the schedule removal and video journeys`
**Status**: Done

---

### T19: Documentar convenções e status

**What**: Registrar no `CLAUDE.md` as convenções da feature e atualizar o handoff do projeto.
**Where**: `CLAUDE.md`
**Depends on**: T18
**Reuses**: o texto atual de Status e das convenções de `training-execution`
**Requirement**: UNSCH-01, VID-02
**Test file**: none (build gate only)

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `CLAUDE.md` cita que desagendar tem guarda no servidor (409) e que o app só mostra a ação com `scheduled_dates`, e que o vídeo de YouTube toca embutido no cartão, sem endereços de infraestrutura
- [x] `.specs/STATE.md` registra tarefas concluídas e o próximo passo (Verifier independente)
- [x] Gate: `npm run typecheck && npm run lint && npm test && npx expo-doctor`
- [x] `npm test` stays green with no test deleted or weakened

**Tests**: none
**Gate**: build
**Commit**: `docs(training): record the schedule removal and video conventions`
**Status**: Done


---

## Phase 7: Correção do player (T20-T22)

O player de T14 (WebView com `uri` do embed `youtube-nocookie.com`) não tocou no aparelho (Expo Go). Causa provável: o embed carregado direto no WebView não leva origem nem Referer e o YouTube recusa (erro 153). Corrigido trocando para `react-native-youtube-iframe`, que monta a própria página local com o `iframe_api`; `classifyVideoUrl` (lista de permissão) continua decidindo o que vira player.

### T20: Registrar a causa e o novo contrato do player

**What**: Spec (suposições, VID-02, VID-07, VID-10) e design (contrato do `VideoPlayer`, riscos) do player novo, com a causa provável da falha anterior.
**Where**: `.specs/features/training-adjustments/spec.md`, `design.md`, `tasks.md`
**Depends on**: T19
**Requirement**: VID-02, VID-07, VID-10
**Tests**: none
**Gate**: build
**Commit**: `docs(training): record the youtube iframe player contract`
**Status**: Done

---

### T21: Trocar o player por react-native-youtube-iframe

**What**: Instalar `react-native-youtube-iframe`; `VideoPlayer` passa só o `videoId` validado, com página local (`useLocalHTML`, `baseUrlOverride` `https://www.youtube.com`) e `webViewProps` restritivos; `isAllowedPlayerRequest` troca `isAllowedEmbedNavigation`; falha por erro do player, do WebView ou 20 s sem `onReady`; mock global `tests/setup-youtube.js` no lugar do mock do WebView.
**Where**: `package.json`, `package-lock.json`, `src/features/training/domain/video.ts`, `src/features/training/components/video-player.tsx`, `tests/setup-youtube.js`, `jest.config.js`, `tests/training/*`, `tests/routes/training-route.test.tsx`, `tests/integration/training-adjustments.test.tsx`
**Depends on**: T20
**Reuses**: `classifyVideoUrl`, `VideoLinks`
**Requirement**: VID-02, VID-04, VID-07, VID-10
**Tests**: unit, component, integration
**Gate**: full + `npx expo-doctor`
**Commit**: `fix(training): play exercise videos with react-native-youtube-iframe`
**Status**: Done

**Done when**:

- [x] O `videoId` do player é o id validado por `classifyVideoUrl`, nunca o endereço cru (teste; mutação confirmada)
- [x] O pacote não carrega domínio de terceiros (`useLocalHTML`; só `www.youtube.com`)
- [x] A lista de permissão, "abrir no navegador" e "não-https ignorado" seguem iguais; o player fecha ao trocar de exercício e sair da tela e exige conexão
- [x] `npm test` stays green with no test deleted or weakened (o mock e os testes do WebView foram trocados pelos do player novo)

---

### T22: Documentar o player novo

**What**: Reescrever a linha "Exercise video" do `CLAUDE.md`.
**Where**: `CLAUDE.md`
**Depends on**: T21
**Requirement**: VID-02
**Tests**: none
**Gate**: build
**Commit**: `docs(training): describe the youtube iframe player`
**Status**: Done

---

## Phase 8: Endurecimento do player (T23-T24)

Achados do Verifier independente (menores, segurança).

### T23: A lista de permissão decide, não o `Linking`

**What**: Com `originWhitelist: ['https://*','about:blank']` toda URL fora dela vai para `Linking.openURL` ANTES de `isAllowedPlayerRequest` (verificado em `react-native-webview/lib/WebViewShared.js`: fora da lista, abre e nem chama o filtro). Passar `['*']` para que o filtro decida e bloqueie (`http:`, `intent:`, `vnd.youtube:`).
**Where**: `src/features/training/components/video-player.tsx`, `tests/training/video-player.test.tsx`, `spec.md`, `design.md`
**Depends on**: T22
**Requirement**: VID-10
**Tests**: component

**Done when**:

- [x] Teste prova o caminho real: monta o `createOnShouldStartLoadWithRequest` do pacote com o `originWhitelist` passado ao WebView e o filtro passado; `intent:`, `vnd.youtube:` e `http:` não chamam `Linking.openURL` e são bloqueados
- [x] Mutação: voltar a lista antiga derruba o teste
- [x] Gate (full) e commit atômico, sem push

**Gate**: full
**Commit**: `fix(training): let the player filter decide before Linking opens`
**Status**: Done

---

### T24: Quadro principal exatamente a página do player

**What**: Como quadro principal só `https://www.youtube.com/` exato (a página local com `baseUrl`; sem consulta nem fragmento). Teste de tabela.
**Where**: `src/features/training/domain/video.ts`, `tests/training/video.test.ts`, `spec.md`, `CLAUDE.md`
**Depends on**: T23
**Requirement**: VID-10
**Tests**: unit

**Done when**:

- [x] Aceita a página esperada; rejeita `/?x`, `/#f`, `/?`, outros caminhos de youtube.com, `http:`, `intent:`
- [x] Mutação: voltar a comparar só o caminho derruba o teste
- [x] Gate (full) e commit atômico, sem push

**Gate**: full
**Commit**: `fix(training): accept only the exact player page as top frame`
**Status**: Done

---

## Phase 9: Identificação do app e diagnóstico do player (T25-T28)

O player de T21 (`baseUrl` `https://www.youtube.com`) também não tocou no aparelho (Expo Go). Hipóteses de uma pesquisa por documentação, código do pacote e issues, sem teste no aparelho: (D1) o YouTube exige que o incorporador se identifique pelo Referer/origem com um identificador do app (reverse-DNS), não por `www.youtube.com`; erro 153 sem identificação, e 152/153 chegam ao `onError` do pacote como `undefined`; (D2) o filtro bloqueia o embed porque o Android entrega `isTopFrame` sempre `true` (react-native-webview 14.0.1, `TopShouldStartLoadWithRequestEvent.kt:18`). Esta fase aplica as duas correções e deixa o motivo da falha visível para a próxima volta de teste.

### T25: Registrar a origem do app e o diagnóstico

**What**: Spec (suposições, VID-07, VID-10, rastreabilidade) e design (contrato de `domain/video` e do `VideoPlayer`, riscos, decisão pendente do identificador do app) da fase 9.
**Where**: `.specs/features/training-adjustments/spec.md`, `design.md`, `tasks.md`
**Depends on**: T24
**Requirement**: VID-07, VID-10
**Tests**: none
**Gate**: quick
**Commit**: `docs(training): record the app origin and the player diagnostics`
**Status**: Done

---

### T26: Origem do app e embed aceito em qualquer quadro

**What**: `PLAYER_BASE_URL` passa a `https://com.evofit.app`; `isAllowedPlayerRequest` aceita `about:blank`, `about:srcdoc`, a página do player e o embed do próprio vídeo também com `isTopFrame` `true`, e bloqueia o resto. Tabela de testes atualizada.
**Where**: `src/features/training/domain/video.ts`, `tests/training/video.test.ts`, `tests/training/video-player.test.tsx`
**Depends on**: T25
**Requirement**: VID-10
**Tests**: unit, component

**Done when**:

- [x] `baseUrlOverride` é `PLAYER_BASE_URL` (`https://com.evofit.app`), com `useLocalHTML`
- [x] Aceita a página (só exata), `about:blank`, `about:srcdoc` e o embed do próprio id em qualquer quadro; rejeita outro id, `http:`, `intent:`, `vnd.youtube:`, `data:`, `blob:`, `javascript:`, outros hosts e caminhos, consulta e fragmento na página
- [x] Mutação: bloquear o embed no quadro principal derruba o teste; aceitar `intent:` derruba o teste
- [x] Gate (full) e commit atômico, sem push

**Gate**: full
**Commit**: `fix(training): set the app origin and allow the embed in any frame`
**Status**: Done

---

### T27: Motivo da falha visível e fallback imediato

**What**: `VideoPlayer` reporta `PlayerFailure` (motivo e código); em `__DEV__` registra `[video] erro <...>`; o erro do player (inclusive `undefined` e 101/150) vai ao "Abrir vídeo" na hora; `VideoLinks` mostra "Não foi possível carregar o vídeo (código N)." ou "(sem código)."
**Where**: `src/features/training/domain/video.ts`, `src/features/training/components/video-player.tsx`, `src/features/training/components/video-links.tsx`, `tests/training/video.test.ts`, `tests/training/video-player.test.tsx`, `tests/training/video-links.test.tsx`, `tests/integration/training-adjustments.test.tsx`
**Depends on**: T26
**Requirement**: VID-07
**Tests**: unit, component, integration

**Done when**:

- [x] Cada motivo (`undefined`, nomes do pacote, `timeout`, `http <status>`, `webview`) vira a linha esperada em `__DEV__`, sem endereço, id, token nem carga; fora de `__DEV__` nada é registrado
- [x] Erro do player sem nome e 101/150 chamam `onFailure` na hora, sem os 20 s
- [x] A mensagem mostra o código ou "sem código"
- [x] Mutação: o erro sem nome esperar o tempo limite derruba o teste
- [x] Gate (full) e commit atômico, sem push

**Gate**: full
**Commit**: `feat(training): show why the video failed and fall back at once`
**Status**: Done

---

### T28: Documentar a origem e o diagnóstico

**What**: Reescrever a linha "Exercise video" do `CLAUDE.md`.
**Where**: `CLAUDE.md`
**Depends on**: T27
**Requirement**: VID-07, VID-10
**Tests**: none
**Gate**: build
**Commit**: `docs(training): describe the app origin and the failure code`
**Status**: Superseded (a origem `com.evofit.app` foi descartada; o texto vai em T32)

---

## Phase 10: Troca para react-native-youtube-bridge (T29-T32)

Evidência de campo: o `react-native-youtube-iframe` não reproduziu no aparelho (Expo Go) em três tentativas (T21, T26, T27); o `react-native-youtube-bridge` reproduziu num projeto de teste do responsável com `useInlineHtml`, `controls`, origem padrão e os eventos `ready`, `stateChange` e `error`. A fase troca o player. `classifyVideoUrl` (lista de permissão) não muda.

### T29: Registrar a troca de player e a auditoria do pacote

**What**: Spec (formato do vídeo, origem, domínios, cookies, autoplay, VID-02, VID-07, VID-10), design (contrato do `VideoPlayer`, auditoria do pacote, riscos) e tasks da troca, com a evidência e o motivo.
**Where**: `.specs/features/training-adjustments/spec.md`, `design.md`, `tasks.md`
**Depends on**: T28
**Requirement**: VID-02, VID-07, VID-10
**Tests**: none
**Gate**: build
**Commit**: `docs(training): record the switch to react-native-youtube-bridge`
**Status**: Done

---

### T30: Adicionar react-native-youtube-bridge

**What**: Instalar `react-native-youtube-bridge` com `npx expo install` (peer `react-native-webview` já presente). O pacote antigo sai em T31, junto com o código que o usa, para cada commit continuar compilando.
**Where**: `package.json`, `package-lock.json`
**Depends on**: T29
**Requirement**: VID-02
**Tests**: none
**Gate**: build
**Commit**: `build(training): add react-native-youtube-bridge`
**Status**: Done

---

### T31: Player com react-native-youtube-bridge

**What**: `VideoPlayer` com `useYouTubePlayer`, `useYouTubeEvent` e `YoutubeView` (`useInlineHtml`, `PLAYER_VARS`, `webViewProps` seguros e filtro `isAllowedPlayerRequest` com `PLAYER_BASE_URL` `https://localhost/`); `PlayerFailure` passa a vir de `error.code`; mock global do pacote; desinstalar `react-native-youtube-iframe`.
**Where**: `package.json`, `package-lock.json`, `src/features/training/domain/video.ts`, `src/features/training/components/video-player.tsx`, `src/features/training/components/video-links.tsx`, `tests/setup-youtube.js`, `tests/training/*`, `tests/routes/training-route.test.tsx`, `tests/integration/training-adjustments.test.tsx`
**Depends on**: T30
**Reuses**: `classifyVideoUrl`, `VideoLinks`, `isAllowedPlayerRequest`
**Requirement**: VID-01 a VID-11
**Tests**: unit, component, integration

**Done when**:

- [x] O pacote recebe só o `videoId` validado por `classifyVideoUrl`, nunca o endereço cru; `useInlineHtml` ligado e sem `webViewUrl`
- [x] `autoplay` e `muted` falsos, `controls` verdadeiro
- [x] Fecha ao trocar de exercício e ao sair da tela; offline mostra "Vídeo precisa de internet."
- [x] `error` do player mostra "(código N)" e "Abrir vídeo" na hora; sem `ready` em 20 s é falha; em `__DEV__` uma linha `[video] erro <código|timeout>`, sem endereço, id nem carga
- [x] Filtro de navegação da auditoria; `webViewProps` sem acesso a arquivos, sem janelas extras, sem conteúdo misto
- [x] Mutações: passar o endereço cru, não fechar ao trocar de exercício, não ir direto ao fallback derrubam algum teste
- [x] `react-native-youtube-iframe` removido (`package.json`, lockfile), `npx expo-doctor` 20/20 e `npm test` verde sem teste apagado ou enfraquecido

**Gate**: full + `npx expo-doctor`
**Commit**: `feat(training): play exercise videos with react-native-youtube-bridge`
**Status**: Done

---

### T32: Documentar o player novo

**What**: Reescrever a linha "Exercise video" do `CLAUDE.md`.
**Where**: `CLAUDE.md`
**Depends on**: T31
**Requirement**: VID-02, VID-07, VID-10
**Tests**: none
**Gate**: build
**Commit**: `docs(training): describe the youtube bridge player`
**Status**: Done

---

### T33: Vídeo dentro do cartão no iOS (`playsinline: true`)

**What**: `PLAYER_VARS.playsinline` passa a `true` (teste do responsável: no iOS `false` abria tela cheia); comentário da constante; o teste de VID-02 afirma o valor novo.
**Where**: `src/features/training/components/video-player.tsx`, `tests/training/video-player.test.tsx`, `tasks.md`
**Depends on**: T32
**Requirement**: VID-02
**Tests**: component
**Done when**:

- [ ] `player.config` é `{ autoplay: false, controls: true, playsinline: true, rel: false, muted: false }` e o teste falha se voltar a `false`
- [ ] O comentário de `PLAYER_VARS` explica a escolha

**Gate**: quick (`npx jest tests/training/video-player.test.tsx`) + typecheck + lint
**Commit**: `feat(training): play exercise videos inside the card on iOS`
**Status**: Pending

---

### T34: Fechar o vídeo ao perder o foco da tela (G6)

**What**: `src/app/training/[date].tsx` usa `useIsFocused()` e passa `active={position === current && focused}` ao cartão; ao voltar, o vídeo não reabre sozinho.
**Where**: `src/app/training/[date].tsx`, `tests/routes/training-route.test.tsx`
**Depends on**: T33
**Requirement**: VID-04
**Tests**: integration (rota)
**Done when**:

- [ ] Abrir outra rota empilhada com o vídeo tocando desmonta o player (`destroy`); voltar não reabre
- [ ] Mutação: remover `&& focused` derruba o teste

**Gate**: quick (`npx jest tests/routes/training-route.test.tsx`) + typecheck + lint
**Commit**: `fix(training): close the exercise video when the screen loses focus`
**Status**: Pending

---

### T35: CLAUDE.md do player e avaliação de cookies (G7)

**What**: Reescrever a linha "Exercise video" do `CLAUDE.md` conforme o código atual; registrar no design a avaliação de `incognito` e `thirdPartyCookiesEnabled: false` (sem alterar o código sem prova em aparelho).
**Where**: `CLAUDE.md`, `.specs/features/training-adjustments/design.md`, `tasks.md`
**Depends on**: T34
**Requirement**: VID-02, VID-10
**Tests**: none
**Done when**:

- [ ] O `CLAUDE.md` descreve o bridge, `useInlineHtml`, o filtro, a troca de privacidade (sem modo sem cookies) e `tests/setup-youtube.js`
- [ ] O design traz a avaliação com a evidência da fonte e a recomendação "testar no aparelho"

**Gate**: build (`npm run typecheck`, `npm run lint`)
**Commit**: `docs(training): refresh the video player notes and cookie review`
**Status**: Pending

---

### T36: Teste de contrato do pacote e versão fixa (G3)

**What**: Teste com o pacote real (`jest.requireActual`) que afirma a superfície usada; `react-native-youtube-bridge` fixo em `2.2.4`.
**Where**: `tests/training/youtube-bridge-contract.test.tsx`, `package.json`, `package-lock.json`
**Depends on**: T35
**Requirement**: VID-02, VID-10
**Tests**: unit
**Done when**:

- [ ] Exports, props, eventos e opções usados existem com a forma esperada; `webViewUrl` não é passado
- [ ] `package.json` sem `^`; lockfile coerente; `npx expo-doctor` verde

**Gate**: quick + `npx expo-doctor`
**Commit**: `test(training): pin the youtube bridge contract and version`
**Status**: Pending

---

### T37: Testes que faltam do player (G4, G5)

**What**: Timeout de 20 s no `VideoLinks` (literal `PLAYER_READY_TIMEOUT_MS`), "Abrir vídeo" externo com o `href` normalizado e `onFailure` mais recente.
**Where**: `tests/training/video-links.test.tsx`, `tests/training/video-player.test.tsx`
**Depends on**: T36
**Requirement**: VID-07, VID-08
**Tests**: component
**Done when**:

- [ ] Sem `ready` em 20 s: "Não foi possível carregar o vídeo." + "Abrir vídeo"; `PLAYER_READY_TIMEOUT_MS` é 20_000
- [ ] O botão externo abre o endereço normalizado; a troca de `onFailure` entre renders chama o novo
- [ ] Mutantes M10c, M19b e M30 derrubam algum teste

**Gate**: quick + typecheck + lint
**Commit**: `test(training): cover the ready timeout, href and latest onFailure`
**Status**: Pending

---

## Phase Execution Map

```
Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5 → Phase 6 → Phase 7 → Phase 8 → Phase 9 → Phase 10

Phase 1:  T1 ------→ T2
Phase 2:  T3 ------→ T4 ------→ T5 ------→ T6 ------→ T7
Phase 3:  T8 ------→ T9 ------→ T10
Phase 4:  T11 ------→ T12 ------→ T13
Phase 5:  T14 ------→ T15 ------→ T16 ------→ T17
Phase 6:  T18 ------→ T19
Phase 7:  T20 ------→ T21 ------→ T22
Phase 8:  T23 ------→ T24
Phase 9:  T25 ------→ T26 ------→ T27 ------→ T28
Phase 10: T29 ------→ T30 ------→ T31 ------→ T32 ------→ T33 ------→ T34 ------→ T35 ------→ T36 ------→ T37
```

Execution is strictly sequential: one worker, one task at a time, in order. Batches for sub-agents (whole phases, about 7 tasks): B1 = Phases 1 and 2 (T1-T7), B2 = Phases 3 and 4 (T8-T13), B3 = Phases 5 and 6 (T14-T19).
