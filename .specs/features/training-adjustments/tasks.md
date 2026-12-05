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

- [ ] Com execuções registradas: 409, mensagem "Já existem cargas registradas para o treino desta data. Remova os registros antes de desagendar.", agendamento e execuções continuam no banco
- [ ] Sem execuções: 200 e o agendamento é apagado; sem agendamento: 404 como antes
- [ ] Gate: `cd ../DashboardMonitoramentoTreinos && venv/bin/python -m pytest tests/exercise_history -q`
- [ ] A suíte inteira do backend segue verde: `cd ../DashboardMonitoramentoTreinos && venv/bin/python -m pytest tests -q`
- [ ] Commit feito no repositório do backend, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `fix(diary): refuse to unschedule a day with registered loads`
**Status**: Pending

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

- [ ] Cada treino traz `scheduled_dates` em ordem crescente de data, com os mesmos agendamentos de `scheduled_count`
- [ ] `has_executions` é verdadeiro só quando o agendamento tem execuções; agendamento legado sem `cycle_id` dentro do período entra na lista
- [ ] Os campos existentes e `scheduled_count` não mudam (o tamanho da lista é igual a `scheduled_count`)
- [ ] Gate: `cd ../DashboardMonitoramentoTreinos && venv/bin/python -m pytest tests/exercise_history -q`
- [ ] A suíte inteira do backend segue verde: `cd ../DashboardMonitoramentoTreinos && venv/bin/python -m pytest tests -q`
- [ ] Commit feito no repositório do backend, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(diary): list the scheduled dates of each cycle training`
**Status**: Pending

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

- [ ] `unscheduleTraining('2026-12-07')` envia `DELETE /diary/calendar/schedule/2026-12-07` uma vez; data fora de `YYYY-MM-DD` falha sem chamar a API
- [ ] 409 e 404 chegam como `AppApiError('http')` com o status (AD-003)
- [ ] O esquema aceita a resposta com e sem `scheduled_dates` e rejeita `scheduled_dates` malformado
- [ ] Gate: `npx jest tests/api/diary-endpoints.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add the unschedule endpoint`
**Status**: Pending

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

- [ ] `concludedDraftDates(db, userId)` devolve as datas distintas com `concluded_version > 0`, só do usuário informado
- [ ] `deleteUnconcludedDraftsOnDate(db, userId, date)` apaga só os rascunhos da data com `concluded_version = 0` e nunca os concluídos nem os de outra data ou usuário
- [ ] Gate: `npx jest tests/local-store/drafts-repo.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): query and clear drafts by date`
**Status**: Pending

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

- [ ] Apaga só a chave do usuário informado; a mesma chave de outro usuário e outras chaves continuam
- [ ] Apagar uma chave inexistente não falha
- [ ] Gate: `npx jest tests/local-store/response-cache-repo.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): delete a stored response`
**Status**: Pending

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

- [ ] Devolve as datas dos rascunhos concluídos do usuário atual e atualiza quando o outbox notifica
- [ ] Falha de leitura do SQLite devolve conjunto vazio sem lançar erro (o servidor ainda protege com 409)
- [ ] Gate: `npx jest tests/training/use-local-concluded-dates.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): read the locally concluded dates`
**Status**: Pending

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

- [ ] Offline devolve `offline` com "Remover precisa de internet." sem chamar a API (UNSCH-09)
- [ ] Data já concluída no aparelho devolve `conflict` sem chamar a API; 409 devolve `conflict` com "Este treino já tem cargas registradas e não pode ser desagendado." (UNSCH-10)
- [ ] 404 devolve `gone` com "Este dia já não tem treino agendado."; rede, tempo esgotado e 5xx devolvem `error` com "Não foi possível remover o agendamento. Tente de novo." (UNSCH-11, UNSCH-12)
- [ ] 2xx apaga os rascunhos não concluídos e a resposta `exercises:<date>` do usuário, remove a consulta `['exercises', date]` e invalida `cycle-trainings` e `available` (UNSCH-08); falha ao limpar o SQLite não desfaz o sucesso
- [ ] Toque repetido durante a chamada devolve `busy` e faz uma só chamada (UNSCH-13)
- [ ] Gate: `npx jest tests/training/use-unschedule.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add the unschedule hook`
**Status**: Pending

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

- [ ] Cada data aparece como "Agendado para dd/mm/aaaa"; sem `dates`, ou lista vazia, não renderiza nada (UNSCH-03, UNSCH-14)
- [ ] Data sem cargas no servidor nem no aparelho mostra o botão "Remover agendamento"; com `has_executions` ou concluída no aparelho mostra "Treino concluído" e nenhum botão (UNSCH-04, UNSCH-05)
- [ ] A data em remoção tem o botão desabilitado; o botão tem papel e rótulo acessíveis e alvo de toque de pelo menos 44 pontos
- [ ] Nenhuma cor fixa no componente
- [ ] Gate: `npx jest tests/training/scheduled-dates.test.tsx && npm run typecheck && npx eslint src/features/training/components/scheduled-dates.tsx`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): add the scheduled dates list`
**Status**: Pending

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

- [ ] Tocar em "Remover agendamento" abre `Alert.alert` "Remover agendamento?" com "O treino de dd/mm/aaaa deixa de estar agendado." e os botões "Cancelar" e "Remover"; Cancelar não chama o hook (UNSCH-06)
- [ ] Confirmar chama o hook uma vez com a data; sucesso mostra "Agendamento removido." e as falhas mostram a mensagem do hook (UNSCH-07, UNSCH-08, UNSCH-10..12)
- [ ] Durante a remoção o botão da data fica desabilitado (UNSCH-13) e as datas ficam ocultas sem `scheduled_dates`
- [ ] Os testes existentes do detalhe (metadados e agendar) seguem passando sem edição
- [ ] Gate: `npx jest tests/training/training-detail.test.tsx && npm run typecheck && npx eslint src/features/training/components/training-detail.tsx`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): remove a schedule from the training detail`
**Status**: Pending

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

- [ ] Treino com duas datas, uma sem cargas e uma com `has_executions`: só a primeira tem botão; confirmar remove a linha depois de recarregar a lista
- [ ] 409 mostra a mensagem e a linha passa a "Treino concluído"; resposta sem `scheduled_dates` não mostra a lista nem o botão
- [ ] Gate: `npm run typecheck && npm run lint && npm test`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: integration
**Gate**: full
**Commit**: `test(training): cover removing a schedule on the detail route`
**Status**: Pending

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

- [ ] `npx expo install react-native-webview` instalou a versão listada em `bundledNativeModules.json` do SDK 58 (14.0.1)
- [ ] `package.json` e `package-lock.json` mudam só por essa dependência
- [ ] Gate: `npm run typecheck && npm run lint && npm test && npx expo-doctor`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: none
**Gate**: build
**Commit**: `chore(training): add react-native-webview`
**Status**: Pending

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

- [ ] O mock renderiza um `View` com `testID` e expõe as props recebidas (`source`, `onShouldStartLoadWithRequest`, `onError`, `onHttpError`) para os testes
- [ ] `jest.config.js` registra o arquivo e nenhum teste existente quebra
- [ ] Gate: `npx jest tests/training/webview-mock.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `test(training): mock the webview in jest`
**Status**: Pending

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

- [ ] Reconhece `youtu.be/<id>`, `youtube.com/watch?v=<id>`, `www.` e `m.`, `/shorts/`, `/embed/`, `/live/`, `/v/` e `youtube-nocookie.com`, devolvendo `kind: 'youtube'` com `embedUrl` `https://www.youtube-nocookie.com/embed/<id>`
- [ ] ID que não casa `^[A-Za-z0-9_-]{11}$` e hosts que não são do YouTube viram `external`; endereço sem `https` devolve `null`; entrada vazia ou inválida devolve `null` sem lançar erro
- [ ] `isAllowedEmbedNavigation(url, id)` aceita só o embed daquele ID e `about:blank`; recusa outro ID, outro host, `http` e `javascript:`
- [ ] Gate: `npx jest tests/training/video.test.ts && npm run typecheck && npx eslint src/features/training/domain/video.ts`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): classify video links`
**Status**: Pending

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

- [ ] Carrega `https://www.youtube-nocookie.com/embed/<id>` com `originWhitelist` apenas `https`, JavaScript ligado, `allowsFullscreenVideo`, `mediaPlaybackRequiresUserAction` e `setSupportMultipleWindows` desligado
- [ ] `onShouldStartLoadWithRequest` devolve verdadeiro só para o embed do ID e `about:blank` (VID-10)
- [ ] `onError` e `onHttpError` chamam `onFailure` (VID-07); o player tem proporção 16:9 e rótulo de acessibilidade
- [ ] Gate: `npx jest tests/training/video-player.test.tsx && npm run typecheck && npx eslint src/features/training/components/video-player.tsx`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): add the embedded video player`
**Status**: Pending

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

- [ ] Um botão "Ver vídeo" por endereço de YouTube e "Abrir vídeo" por `https` que não é do YouTube; endereço sem `https` não gera botão (VID-01, VID-08, VID-09)
- [ ] Online, "Ver vídeo" mostra o player e o rótulo vira "Fechar vídeo"; tocar de novo remove o player (VID-02, VID-03); abrir outro endereço substitui o player (VID-05)
- [ ] Offline mostra "Vídeo precisa de internet." e não monta o player (VID-06)
- [ ] Falha do player mostra "Não foi possível carregar o vídeo." e "Abrir vídeo", que abre o navegador do sistema (VID-07); `active = false` desmonta o player
- [ ] Os testes de links de vídeo que já existem seguem passando; os que descreviam abrir o YouTube para endereços de YouTube são atualizados à spec nova na mesma tarefa, sem apagar casos de `https` comum e de `http`
- [ ] Gate: `npx jest tests/training/video-links.test.tsx && npm run typecheck && npx eslint src/features/training/components/video-links.tsx`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): show the video inside the exercise`
**Status**: Pending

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

- [ ] Com vídeo aberto, o player aparece antes das entradas de carga no cartão (VID-02)
- [ ] Abrir e fechar o vídeo mantém as cargas digitadas e as séries marcadas (VID-11)
- [ ] `active={false}` fecha o vídeo aberto (VID-04); `active` ausente vale `true`
- [ ] Os testes existentes do cartão seguem passando sem edição
- [ ] Gate: `npx jest tests/training/exercise-card.test.tsx && npm run typecheck && npx eslint src/features/training/components/exercise-card.tsx`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): place the video above the loads`
**Status**: Pending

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

- [ ] Com o vídeo aberto no exercício 1, ir para o exercício 2 desmonta o player (VID-04)
- [ ] Sair da tela desmonta o player; os testes existentes da rota seguem passando sem edição
- [ ] Gate: `npm run typecheck && npm run lint && npm test`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: integration
**Gate**: full
**Commit**: `feat(training): close the video when the exercise changes`
**Status**: Pending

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

- [ ] Agendar, remover e ver a data sumir da lista e o treino do dia sumir da lista de treinos (botão "Executar")
- [ ] Concluir um exercício do dia esconde o botão "Remover agendamento" dessa data mesmo antes do envio
- [ ] Remover descarta rascunhos não concluídos da data e mantém os concluídos de outra data
- [ ] Abrir o vídeo, mudar uma carga e fechar o vídeo mantém a carga
- [ ] Nenhuma saída de console contém token, senha nem o endereço do vídeo durante essas jornadas
- [ ] Gate: `npm run typecheck && npm run lint && npm test`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: integration
**Gate**: full
**Commit**: `test(training): cover the schedule removal and video journeys`
**Status**: Pending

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

- [ ] `CLAUDE.md` cita que desagendar tem guarda no servidor (409) e que o app só mostra a ação com `scheduled_dates`, e que o vídeo de YouTube toca embutido no cartão, sem endereços de infraestrutura
- [ ] `.specs/STATE.md` registra tarefas concluídas e o próximo passo (Verifier independente)
- [ ] Gate: `npm run typecheck && npm run lint && npm test && npx expo-doctor`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: none
**Gate**: build
**Commit**: `docs(training): record the schedule removal and video conventions`
**Status**: Pending

---

## Phase Execution Map

```
Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5 → Phase 6

Phase 1:  T1 ------→ T2
Phase 2:  T3 ------→ T4 ------→ T5 ------→ T6 ------→ T7
Phase 3:  T8 ------→ T9 ------→ T10
Phase 4:  T11 ------→ T12 ------→ T13
Phase 5:  T14 ------→ T15 ------→ T16 ------→ T17
Phase 6:  T18 ------→ T19
```

Execution is strictly sequential: one worker, one task at a time, in order. Batches for sub-agents (whole phases, about 7 tasks): B1 = Phases 1 and 2 (T1-T7), B2 = Phases 3 and 4 (T8-T13), B3 = Phases 5 and 6 (T14-T19).
