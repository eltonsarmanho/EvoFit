# Diário e Histórico (diary-history) — Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, adequacy review, Verifier, discrimination sensor).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/diary-history/design.md`
**Spec**: `.specs/features/diary-history/spec.md`
**Status**: Approved

---

## Test Coverage Matrix

> Generated from codebase, project guidelines and spec - confirm before Execute. Guidelines found: `CLAUDE.md` (typecheck, lint and tests before declaring a task done; tests in `tests/`; `@/` maps to `src/`; colors only from tokens), `AGENTS.md` (check Expo SDK 58 docs before using an API from memory), `jest.config.js` (preset `jest-expo`, `testMatch: tests/**/*.test.ts?(x)`, no coverage threshold). The 1371 existing tests are the floor and the style reference (fake Axios adapter, `renderRouter`, `sql.js` behind `LocalDb`).

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Domínio puro (`features/diary/domain`) | unit | All branches; 1:1 to spec ACs; every listed edge case | `tests/diary/*.test.ts` | `npx jest tests/diary` |
| Endpoints e esquemas (`services/endpoints/diary.ts`) | unit | Request shape, schema accept and reject, error mapping; fake Axios adapter | `tests/api/*.test.ts` | `npx jest tests/api` |
| Hooks (`use-*`, `queries.ts`) | unit | Every branch and error mapping of the spec; via `renderHook`; stored copy rules | `tests/diary/*.test.tsx` | `npx jest tests/diary` |
| Componentes (`features/diary/components`) | component | Rendered text, accessibility props, interaction per AC; no hard-coded colors | `tests/diary/*.test.tsx` | `npx jest tests/diary` |
| Rotas (`src/app/(tabs)/diario/**`) | integration | `renderRouter` with the real route files, happy path plus each listed state and error | `tests/routes/diario-*.test.tsx` | `npx jest tests/routes` |
| Jornadas | integration | Whole flows with `sql.js`, fake adapter | `tests/integration/*.test.tsx` | `npx jest tests/integration` |
| Tokens, tipos, docs, exports | none | - (build gate only) | - | build gate only |

No new dependency. Tests that guard the data rules (carga sugerida nunca registrada, `readThrough` só em rede/5xx, usuário isolado, limite de 3 chamadas) must fail against a deliberate mutation; the Verifier's discrimination sensor checks them.

## Gate Check Commands

> Generated from `package.json` and `jest.config.js` - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After tasks with unit/component tests | `npx jest <task test files> && npm run typecheck && npx eslint <files created or changed by the task>` |
| Full | After route and integration tasks and phase ends | `npm run typecheck && npm run lint && npm test` |
| Build | After the last task and tasks without tests | `npm run typecheck && npm run lint && npm test && npx expo-doctor` |

Global rules: `npm test` stays green at the end of every task and a task never deletes or weakens an existing test. Nothing in this feature touches the backend, the VM or the remote (no push, no deploy). Commands are never chained with `;` (a lint failure must stop the commit).

---

## Execution Plan

Phases run in order; tasks inside a phase run in order. Each diagram starts with the last task of the previous phase to show the cross-phase link.

### Fase 1: Regras de domínio

```
T1 → T2 → T3 → T4 → T5 → T6
```

### Fase 2: Dados e leituras

```
T6 → T7 → T8 → T9 → T10 → T11 → T12 → T13
```

### Fase 3: Componentes do calendário e rotas

```
T13 → T14 → T15 → T16 → T17 → T18 → T19 → T20 → T21
```

### Fase 4: Detalhe do dia

```
T21 → T22 → T23 → T24 → T25
```

### Fase 5: Progressão

```
T25 → T26 → T27 → T28
```

### Fase 6: Fechamento

```
T28 → T29 → T30
```

### Fase 7: Correções da validação

```
T30 → T31 → T32 → T33 → T34 → T35 → T36 → T37
```

---

## Task Breakdown

### T1: Grade e navegação do mês

**What**: Funções puras da grade do mês, do rótulo e da janela de navegação.
**Where**: `src/features/diary/domain/calendar.ts`
**Depends on**: None
**Reuses**: `localIsoDate` de `domain/dates.ts` (só como referência de data local)
**Requirement**: DIARY-01, DIARY-02, DIARY-03
**Test file**: tests/diary/calendar.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `buildMonthGrid` devolve semanas dom–sáb com `null` antes do dia 1 e depois do último dia; meses de 28, 29, 30 e 31 dias (inclui fevereiro bissexto) têm exatamente esses dias
- [x] `monthLabel(2026, 12)` = "Dezembro de 2026"; todos os 12 nomes em português
- [x] `shiftMonth` vira o ano em dezembro→janeiro e janeiro→dezembro
- [x] `canGo` bloqueia o 25º mês antes e o 13º depois do mês atual e libera o 24º e o 12º
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(diary): add the month grid and navigation rules`
**Status**: Done

---

### T2: Tokens de zona de FC

**What**: Acrescentar `zone0`..`zone5` às paletas clara e escura.
**Where**: `src/theme/tokens.ts`
**Depends on**: T1
**Reuses**: `palette` e `ThemeColors`
**Requirement**: DIARY-08
**Test file**: tests/ui/theme.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] As duas paletas têm as seis chaves com hex válido e a mesma lista de chaves (o tipo `ThemeColors` as inclui)
- [x] Nenhuma cor nova fora de `tokens.ts`
- [x] Gate: `tests/ui/theme.test.ts` criado nesta task e verde
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(theme): add the heart-rate zone tokens`
**Status**: Done

---

### T3: Chip de zona

**What**: `zoneChip` mapeia `intensity_zone` para texto e token.
**Where**: `src/features/diary/domain/zones.ts`
**Depends on**: T2
**Reuses**: tokens de T2
**Requirement**: DIARY-07, DIARY-08
**Test file**: tests/diary/zones.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] "Zona 0".."Zona 5" viram `Z0`..`Z5` com o token `zoneN` correspondente; "Sem FC" vira `S/FC` com token neutro
- [x] Qualquer outro valor, `null` e texto vazio devolvem `null`
- [x] Nenhum valor hex aparece no módulo
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(diary): map the heart-rate zone to a chip`
**Status**: Done

---

### T4: Regras de carga

**What**: `topLoad`, `formatVariation` e `describeLoad` para `actual_weight`.
**Where**: `src/features/diary/domain/loads.ts`
**Depends on**: T3
**Reuses**: `formatLoad`/vírgula decimal de `domain/loads.ts` do treino, se servir
**Requirement**: DIARY-16, DIARY-32
**Test file**: tests/diary/loads.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `topLoad("40-45kg")` = 45; `"85kg"` = 85; `"42,5kg"` e `"42.5kg"` = 42.5; `""`, `null` e texto sem número = `null`
- [x] `formatVariation(40, 42.5)` = "+2,5 kg"; (45, 40) = "−5 kg" (sinal U+2212); iguais = "igual"; qualquer `null` = `null`
- [x] `describeLoad("")` = "Peso corporal"; formato desconhecido volta como veio
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(diary): add the load display and variation rules`
**Status**: Done

---

### T5: Concorrência limitada

**What**: `runLimited` executa no máximo N tarefas ao mesmo tempo.
**Where**: `src/features/diary/domain/concurrency.ts`
**Depends on**: T4
**Reuses**: nenhum
**Requirement**: DIARY-31
**Test file**: tests/diary/concurrency.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Com limite 3 e 8 itens, nunca há mais de 3 em andamento (medido por contador)
- [x] Uma tarefa que falha não impede as outras; o resultado traz sucesso e falha por item, na ordem de entrada
- [x] `onProgress` é chamado uma vez por item concluído; lista vazia resolve `[]`
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(diary): add a bounded-concurrency runner`
**Status**: Done

---

### T6: Datas concluídas

**What**: `doneDates` une `scheduled_dates` do servidor e as datas concluídas no aparelho.
**Where**: `src/features/diary/domain/done-dates.ts`
**Depends on**: T5
**Reuses**: tipos `CycleTrainings` de `services/endpoints/diary.ts`
**Requirement**: DIARY-06, DIARY-13, DIARY-28, DIARY-29
**Test file**: tests/diary/done-dates.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Devolve o conjunto das datas com `has_executions` de todos os treinos dos ciclos, unido às do aparelho
- [x] Devolve `null` quando nenhum treino traz `scheduled_dates` (backend antigo) ou a lista de ciclos é nula
- [x] Com `scheduled_dates` presente e vazio, devolve só as datas do aparelho; `doneCount(training, local)` conta as concluídas de um treino
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(diary): derive the concluded dates`
**Status**: Done

---

### T7: Endpoint do calendário do mês

**What**: `getCalendarMonth` e seu esquema.
**Where**: `src/services/endpoints/diary.ts`
**Depends on**: T6
**Reuses**: `parse`, `apiClient`
**Requirement**: DIARY-01, DIARY-08
**Test file**: tests/api/diary-calendar-endpoints.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] GET `/diary/calendar/month` com `params` `year` e `month`, sem `google_id`
- [x] O esquema aceita `days[]` com os campos usados, ignora `zone_color` (não aparece no resultado) e `has_workout_log`, aceita `summary` parcial
- [x] Resposta inválida (sem `days`, data malformada) vira erro de validação do `parse`; 4xx/5xx viram `AppApiError`
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(diary): add the calendar month endpoint`
**Status**: Done

---

### T8: Endpoint das execuções

**What**: `getExecutions` e seu esquema.
**Where**: `src/services/endpoints/diary.ts`
**Depends on**: T7
**Reuses**: `parse`, `apiClient`
**Requirement**: DIARY-15
**Test file**: tests/api/diary-calendar-endpoints.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] GET `/diary/exercise-executions` com `params.schedule_id`
- [x] O esquema aceita `actual_weight` e `sets_completed` nulos e ignora campos extras
- [x] Lista vazia é válida; item sem `exercise_id` é recusado
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(diary): add the exercise executions endpoint`
**Status**: Done

---

### T9: Exportar o núcleo de leitura

**What**: Exportar `canFallBack` e `shouldRetry` de `training/queries.ts` (`readThrough` já é exportado).
**Where**: `src/features/training/queries.ts`
**Depends on**: T8
**Reuses**: a própria função
**Requirement**: DIARY-36, DIARY-37
**Test file**: tests/training/use-day-exercises.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `canFallBack` e `shouldRetry` exportados sem mudar comportamento
- [x] Os testes existentes de leitura seguem verdes sem alteração
- [x] Gate: `npm test` inteiro
- [x] Gate (build): `npm run typecheck && npm run lint && npm test && npx expo-doctor`
- [x] Commit atômico feito, sem push

**Tests**: none
**Gate**: build
**Commit**: `refactor(training): export the read-through helpers`
**Status**: Done

---

### T10: Leituras do mês e das execuções

**What**: `useCalendarMonth` e `useExecutions`, ambos por `readThrough`.
**Where**: `src/features/diary/queries.ts`
**Depends on**: T9
**Reuses**: `readThrough`, `shouldRetry`, `trainingKeys` como molde
**Requirement**: DIARY-04, DIARY-35, DIARY-36, DIARY-37, DIARY-38
**Test file**: tests/diary/use-diary-queries.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Chave por mês (`['calendar', y, m]`): trocar de mês e uma resposta atrasada do mês anterior não sobrescreve o mês atual
- [x] Sucesso grava `calendar:YYYY-MM` e `executions:<id>` para o usuário atual; falha de rede e 5xx servem a cópia com `source: 'cache'`; 4xx e cópia inválida não
- [x] `useExecutions(undefined)` não consulta; nenhuma chave de consulta contém token ou carga
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(diary): read the month and the executions with a stored copy`
**Status**: Done

---

### T11: Datas concluídas em hook

**What**: `useDoneDates` combina `useCycleTrainings` e `useLocalConcludedDates` por `doneDates`.
**Where**: `src/features/diary/use-done-dates.ts`
**Depends on**: T10
**Reuses**: `useCycleTrainings`, `useLocalConcludedDates`, `doneDates`
**Requirement**: DIARY-06, DIARY-13
**Test file**: tests/diary/use-done-dates.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Com `scheduled_dates`, devolve servidor ∪ aparelho; sem `scheduled_dates` ou com `cycle-trainings` falho, devolve `null` sem lançar
- [x] Um exercício concluído no aparelho aparece sem esperar o servidor
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(diary): expose the concluded dates as a hook`
**Status**: Done

---

### T12: Detalhe do dia em hook

**What**: `useDayDetail(date)` compõe exercícios, execuções, rascunhos e o dia do mês.
**Where**: `src/features/diary/use-day-detail.ts`
**Depends on**: T11
**Reuses**: `useDayExercises`, `useExecutions`, `getDrafts`, `buildPayload`, `useCalendarMonth`
**Requirement**: DIARY-15, DIARY-16, DIARY-17, DIARY-18, DIARY-19, DIARY-20, DIARY-24, DIARY-25
**Test file**: tests/diary/use-day-detail.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Cada exercício vira `registered` (execução, com "Peso corporal" para vazio), `pending` (rascunho concluído e `saved_version < concluded_version`, carga via `buildPayload`) ou `none`
- [x] O `weight` de `exercises/{date}` nunca vira carga registrada (teste com `weight` preenchido e sem execução)
- [x] 404, lista vazia e resposta inválida resolvem `none`; execuções falhando com exercícios ok sinalizam `loadsFailed` e nenhuma linha vira `none`
- [x] O bloco de FC vem do dia do mês e é opcional: mês indisponível não gera erro
- [x] Usa só os rascunhos do usuário atual
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(diary): compose the day detail`
**Status**: Done

---

### T13: Progressão em hook

**What**: `useProgression` carrega as sessões concluídas de um treino com concorrência limitada.
**Where**: `src/features/diary/use-progression.ts`
**Depends on**: T12
**Reuses**: `runLimited`, `readThrough`, `exercisesCacheKey`
**Requirement**: DIARY-31, DIARY-33, DIARY-34, DIARY-36
**Test file**: tests/diary/use-progression.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Lê só as datas recebidas, no máximo 3 sessões ao mesmo tempo; expõe `loaded/total` para "Carregando sessão X de Y"
- [x] Por exercício (ordem da sessão mais recente), sessões da mais antiga à mais recente com `describeLoad` e variação de `topLoad`
- [x] Sessões que falham ficam em `failed`; `retryFailed()` repete só elas e mantém as carregadas
- [x] `source` é `cache` se alguma sessão veio da cópia; sem datas não faz chamadas
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `feat(diary): load the cycle progression on demand`
**Status**: Done

---

### T14: Rótulo de dados guardados

**What**: `StaleLabel`: "Atualizado há <tempo>" e "Tentar de novo".
**Where**: `src/features/diary/components/stale-label.tsx`
**Depends on**: T13
**Reuses**: `formatAge`, `Button`, tokens
**Requirement**: DIARY-36
**Test file**: tests/diary/stale-label.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Mostra "Atualizado há 3 min" a partir de `fetchedAt` e chama `onRetry` ao tocar em "Tentar de novo"
- [x] Cores só de tokens; rótulo de acessibilidade presente
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(diary): add the stored-data label`
**Status**: Done

---

### T15: Chip de zona na tela

**What**: `ZoneChip` com texto, borda da zona e fundo neutro.
**Where**: `src/features/diary/components/zone-chip.tsx`
**Depends on**: T14
**Reuses**: `zoneChip`, tokens
**Requirement**: DIARY-07, DIARY-08, DIARY-09
**Test file**: tests/diary/zone-chip.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Renderiza o texto `Z3` e `S/FC`; entrada inválida não renderiza nada
- [x] A borda usa o token da zona e o texto usa `text`; rótulo de acessibilidade "Zona 3"
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(diary): add the zone chip`
**Status**: Done

---

### T16: Célula do dia

**What**: `DayCell` com número, ponto, check e chip.
**Where**: `src/features/diary/components/day-cell.tsx`
**Depends on**: T15
**Reuses**: `ZoneChip`, tokens
**Requirement**: DIARY-05, DIARY-06, DIARY-09, DIARY-11
**Test file**: tests/diary/day-cell.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Ponto só com treino agendado; check só quando concluído; chip só com zona válida
- [x] O rótulo de acessibilidade traz data por extenso, nome do treino, "Treino concluído" e a zona quando existirem; hoje é destacado
- [x] Tocar chama `onPress(date)`; dia sem dados não mostra marcas
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(diary): add the calendar day cell`
**Status**: Done

---

### T17: Cabeçalho do mês

**What**: `MonthHeader` com o mês por extenso e os botões.
**Where**: `src/features/diary/components/month-header.tsx`
**Depends on**: T16
**Reuses**: `monthLabel`, `canGo`, `Button`
**Requirement**: DIARY-02, DIARY-03
**Test file**: tests/diary/month-header.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Mostra "Dezembro de 2026" e os botões "Mês anterior" e "Próximo mês"
- [x] Os botões ficam desabilitados nos limites (24 antes, 12 depois) e chamam `onShift(±1)` fora deles
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(diary): add the month header`
**Status**: Done

---

### T18: Grade do mês

**What**: `MonthGrid` com os dias da semana e as células.
**Where**: `src/features/diary/components/month-grid.tsx`
**Depends on**: T17
**Reuses**: `buildMonthGrid`, `DayCell`
**Requirement**: DIARY-01, DIARY-09
**Test file**: tests/diary/month-grid.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Cabeçalho Dom a Sáb e todas as células do mês, com vazias antes do dia 1
- [x] Dia ausente em `days[]` renderiza sem marcas; `done` e `today` chegam à célula certa
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(diary): add the month grid`
**Status**: Done

---

### T19: Resumo do mês

**What**: `MonthSummary` com agendados e atividades.
**Where**: `src/features/diary/components/month-summary.tsx`
**Depends on**: T18
**Reuses**: tokens
**Requirement**: DIARY-10
**Test file**: tests/diary/month-summary.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Mostra "Treinos agendados: N" e "Atividades: M"
- [x] Não mostra `total_workouts_logged` nem `completion_rate` mesmo quando presentes; `summary` ausente não renderiza
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(diary): add the month summary`
**Status**: Done

---

### T20: Aba Diário

**What**: Registrar a aba e a pilha `diario`.
**Where**: `src/app/(tabs)/_layout.tsx`
**Depends on**: T19
**Reuses**: `Tabs.Screen` de Treinos, `CalendarDays` do lucide
**Requirement**: DIARY-01
**Test file**: tests/routes/diario-tab.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] A aba "Diário" aparece depois de "Treinos" e abre `diario/index`
- [x] `diario/_layout.tsx` é uma `Stack` sem cabeçalho com `index` e `[date]`
- [x] Gate: os testes de rota existentes seguem verdes
- [x] Gate (full): `npm run typecheck && npm run lint && npm test`
- [x] Commit atômico feito, sem push

**Tests**: integration
**Gate**: full
**Commit**: `feat(diary): add the Diário tab`
**Status**: Done

---

### T21: Tela do calendário

**What**: `diario/index` com mês, grade, resumo e estados.
**Where**: `src/app/(tabs)/diario/index.tsx`
**Depends on**: T20
**Reuses**: `useCalendarMonth`, `useDoneDates`, `MonthHeader`, `MonthGrid`, `MonthSummary`, `StaleLabel`, `OfflineBanner`
**Requirement**: DIARY-01, DIARY-04, DIARY-10, DIARY-11, DIARY-12, DIARY-13, DIARY-36
**Test file**: tests/routes/diario-index.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Abre no mês de hoje, troca de mês e mostra só o mês escolhido por último
- [x] Tocar num dia navega para `diario/<YYYY-MM-DD>`
- [x] Falha sem cópia: erro e "Tentar de novo" no lugar da grade, com cabeçalho e botões mantidos; com cópia: grade e "Atualizado há"
- [x] `cycle-trainings` falho: grade sem checks e sem mensagem de erro
- [x] Foco da tela recarrega `cycle-trainings`
- [x] Gate (full): `npm run typecheck && npm run lint && npm test`
- [x] Commit atômico feito, sem push

**Tests**: integration
**Gate**: full
**Commit**: `feat(diary): add the calendar screen`
**Status**: Done

---

### T22: Linha de carga do exercício

**What**: `ExerciseLoadRow` com a carga registrada, pendente ou ausente.
**Where**: `src/features/diary/components/exercise-load-row.tsx`
**Depends on**: T21
**Reuses**: `StatusBadge`, `describeLoad`
**Requirement**: DIARY-16, DIARY-17, DIARY-18, DIARY-19
**Test file**: tests/diary/exercise-load-row.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `registered`: "Carga registrada: 40-45kg" e "3 séries" quando existir; vazio: "Peso corporal"
- [x] `pending`: carga do rascunho com selo "Pendente de envio"; `none`: "Sem carga registrada"
- [x] Nunca mostra `weight` sugerido
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(diary): add the exercise load row`
**Status**: Done

---

### T23: Bloco de frequência cardíaca

**What**: `HeartRateBlock` com FC, zona e calorias.
**Where**: `src/features/diary/components/heart-rate-block.tsx`
**Depends on**: T22
**Reuses**: tokens
**Requirement**: DIARY-21, DIARY-22
**Test file**: tests/diary/heart-rate-block.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] "FC média 132 bpm · máxima 171 bpm", "Zona 3" e "420 kcal" arredondado
- [x] Atividade sem FC: "Atividade registrada sem frequência cardíaca" e kcal quando existir
- [x] `avg_hr` ou `max_hr` nulo omite só o valor que falta, sem "null" nem "NaN"; sem atividade não renderiza
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(diary): add the heart-rate block`
**Status**: Done

---

### T24: Detalhe do dia na tela

**What**: `DayDetail` com cabeçalho, linhas, bloco de FC e ação.
**Where**: `src/features/diary/components/day-detail.tsx`
**Depends on**: T23
**Reuses**: `ExerciseLoadRow`, `HeartRateBlock`, `StaleLabel`, `Button`
**Requirement**: DIARY-15, DIARY-20, DIARY-23, DIARY-24, DIARY-25, DIARY-36
**Test file**: tests/diary/day-detail.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Data por extenso, `training_type`, exercícios em `order` e "Abrir treino" levando a `training/<date>` (inclusive data passada)
- [x] Sem treino: "Nenhum treino agendado para este dia." e sem botão (o bloco de FC continua)
- [x] `loadsFailed`: aviso e "Tentar de novo" sem "Sem carga registrada"; falha total sem cópia: "Não foi possível carregar o dia. Tente de novo."; cópia: "Atualizado há"
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(diary): add the day detail`
**Status**: Done

---

### T25: Rota do dia

**What**: `diario/[date]` valida a data e recarrega ao voltar.
**Where**: `src/app/(tabs)/diario/[date].tsx`
**Depends on**: T24
**Reuses**: `isValidIsoDate`, `useDayDetail`, `DayDetail`, `useFocusEffect`
**Requirement**: DIARY-14, DIARY-26
**Test file**: tests/routes/diario-date.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Data inválida mostra "Data inválida." sem nenhuma chamada à API
- [x] Ao voltar de `training/<date>` o dia é recarregado
- [x] Nenhum parâmetro de rota, chave de consulta ou log contém token ou carga
- [x] Gate (full): `npm run typecheck && npm run lint && npm test`
- [x] Commit atômico feito, sem push

**Tests**: integration
**Gate**: full
**Commit**: `feat(diary): add the day route`
**Status**: Done

---

### T26: Lista de cargas por sessão

**What**: `SessionLoadList` por exercício, com variação.
**Where**: `src/features/diary/components/session-load-list.tsx`
**Depends on**: T25
**Reuses**: `describeLoad`, `formatVariation`
**Requirement**: DIARY-31, DIARY-32
**Test file**: tests/diary/session-load-list.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Cada linha "02/12 — 40kg" na ordem do treino e da mais antiga à mais recente
- [x] Variação "+2,5 kg", "−5 kg" ou "igual" só entre sessões com número; "Peso corporal" sem variação
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(diary): add the session load list`
**Status**: Done

---

### T27: Lista de progressão

**What**: `ProgressionList` com ciclos, aderência e treino expansível.
**Where**: `src/features/diary/components/progression-list.tsx`
**Depends on**: T26
**Reuses**: `useProgression`, `doneCount`, `SessionLoadList`, `StaleLabel`
**Requirement**: DIARY-28, DIARY-29, DIARY-30, DIARY-33, DIARY-34
**Test file**: tests/diary/progression-list.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Ciclo com nome e período `dd/mm/aaaa a dd/mm/aaaa`; "Treino A — 2 de 3 concluídos"
- [x] Sem `scheduled_dates`: "Disponível depois da atualização do servidor."; sem ciclo: "Nenhum ciclo ativo."; sem concluídas: "Nenhuma carga registrada neste ciclo ainda."
- [x] Tocar no treino carrega só as datas concluídas e mostra "Carregando sessão X de Y"; falhas: "Não foi possível carregar N sessões." e retry parcial
- [x] Gate (quick): `npx jest <arquivos de teste da task> && npm run typecheck && npx eslint <arquivos da task>`
- [x] Commit atômico feito, sem push

**Tests**: component
**Gate**: quick
**Commit**: `feat(diary): add the progression list`
**Status**: Done

---

### T28: Alternância Calendário | Progressão

**What**: Ligar `ProgressionList` à tela com a alternância.
**Where**: `src/app/(tabs)/diario/index.tsx`
**Depends on**: T27
**Reuses**: `ProgressionList`, `useCycleTrainings`
**Requirement**: DIARY-27
**Test file**: tests/routes/diario-index.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] "Calendário" e "Progressão" alternam sem perder o mês escolhido
- [x] Abrir "Progressão" lê `cycle-trainings` e mostra a lista; o estado de erro e o selo de dados guardados aparecem
- [x] Os testes de DIARY-01..13 da tela seguem verdes
- [x] Gate (full): `npm run typecheck && npm run lint && npm test`
- [x] Commit atômico feito, sem push

**Tests**: integration
**Gate**: full
**Commit**: `feat(diary): switch between calendar and progression`
**Status**: Done

---

### T29: Jornadas offline e de usuário

**What**: Teste de jornada: abrir online, cair a rede, reabrir; trocar de usuário.
**Where**: `tests/integration/diary-offline.test.tsx`
**Depends on**: T28
**Reuses**: `sql.js`, adaptador falso, `renderRouter` como nos testes de integração do treino
**Requirement**: DIARY-35, DIARY-36, DIARY-37, DIARY-38, DIARY-39
**Test file**: tests/integration/diary-offline.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Mês e dia abertos online reabrem em modo avião com "Atualizado há"; 4xx não usa cópia; cópia inválida é ignorada
- [x] Outro usuário que entra não vê nenhuma cópia do anterior (`calendar:`, `executions:`)
- [x] Mês nunca aberto e sem rede mostra o erro, sem dados inventados
- [x] Gate (full): `npm run typecheck && npm run lint && npm test`
- [x] Commit atômico feito, sem push

**Tests**: integration
**Gate**: full
**Commit**: `test(diary): cover the offline and user-switch journeys`
**Status**: Done

---

### T30: Fechamento da feature

**What**: Registrar a feature no `CLAUDE.md` e atualizar o handoff do `STATE.md`.
**Where**: `CLAUDE.md`
**Depends on**: T29
**Reuses**: convenções por feature já escritas ali
**Requirement**: DIARY-01..DIARY-39

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `CLAUDE.md` descreve a aba Diário, a regra "carga registrada vem só de `exercise-executions`" e a dependência de `scheduled_dates`; sem detalhes de infraestrutura
- [x] `.specs/STATE.md` (Handoff) aponta o Verifier como próximo passo e fecha o status de `training-adjustments`
- [x] Traceability do spec: todos os IDs em `Implementing`
- [x] Gate Build completo: `npm run typecheck && npm run lint && npm test && npx expo-doctor`
- [x] Gate (build): `npm run typecheck && npm run lint && npm test && npx expo-doctor`
- [x] Commit atômico feito, sem push

**Tests**: none
**Gate**: build
**Commit**: `docs(diary): record the diary conventions`
**Status**: Done

---

### T31: topLoad só aceita formatos de carga conhecidos

**What**: `topLoad` devolve número só para pirâmide `"10-20-30kg"` e valor único (`"40"`, `"42,5"`, `"42.5"`), com ou sem `kg`; `"3x12"` (3 séries de 12 repetições) e qualquer outro texto não geram carga nem variação.
**Where**: `src/features/diary/domain/loads.ts`
**Depends on**: T30
**Reuses**: o que já existe na feature
**Requirement**: DIARY-32, DIARY-16 (edge case de formato desconhecido)
**Test file**: tests/diary/loads.test.ts, tests/diary/use-progression.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Teste vermelho primeiro: `"3x12"`, `"3 x 12"`, `"12 reps"`, `"elástico 2"` -> `null`; depois verde
- [x] Formatos válidos (pirâmide, valor único com vírgula ou ponto, com ou sem `kg`) seguem com o maior número
- [x] Progressão com carga em formato desconhecido mostra o texto como veio e nenhuma variação
- [x] Mutação rápida: afrouxar a validação faz o teste cair
- [x] Gate (quick): `npx jest <test files> && npm run typecheck && npx eslint <files changed>`
- [x] Commit atômico feito, sem push

**Tests**: unit
**Gate**: quick
**Commit**: `fix(diary): ignore load text in unknown formats`
**Status**: Done

---

### T32: Arredondamento da FC fixado

**What**: Spec DIARY-21 passa a dizer que FC média e máxima são arredondadas ao inteiro mais próximo; teste com dados fracionários.
**Where**: `.specs/features/diary-history/spec.md`, `tests/diary/heart-rate-block.test.tsx`
**Depends on**: T31
**Reuses**: o que já existe na feature
**Requirement**: DIARY-21
**Test file**: tests/diary/heart-rate-block.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] DIARY-21 cita o arredondamento ao inteiro mais próximo
- [x] Fixture `142.6`/`170.4` exibe `FC média 143 bpm · máxima 170 bpm`
- [x] Mutação rápida: remover `Math.round` faz o teste cair
- [x] Gate (quick): `npx jest <test files> && npm run typecheck && npx eslint <files changed>`
- [x] Commit atômico feito, sem push

**Tests**: component
**Gate**: quick
**Commit**: `test(diary): pin the heart-rate rounding`
**Status**: Done

---

### T33: DIARY-05 alinhado ao rótulo da célula

**What**: O ponto é decorativo e sem texto; a marca "Treino agendado" é transmitida pelo nome do treino no rótulo de acessibilidade da célula. O spec é ajustado e o rótulo é afirmado em teste.
**Where**: `.specs/features/diary-history/spec.md`, `tests/diary/day-cell.test.tsx`
**Depends on**: T32
**Reuses**: o que já existe na feature
**Requirement**: DIARY-05
**Test file**: tests/diary/day-cell.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] DIARY-05 descreve o ponto decorativo e o nome do treino no rótulo
- [x] Teste afirma o rótulo exato com o treino e que o ponto não tem rótulo próprio
- [x] Gate (quick): `npx jest <test files> && npm run typecheck && npx eslint <files changed>`
- [x] Commit atômico feito, sem push

**Tests**: component
**Gate**: quick
**Commit**: `test(diary): pin the day cell label per DIARY-05`
**Status**: Done

---

### T34: Um só "Tentar de novo" na progressão

**What**: Quando o selo de cópia guardada e a falha parcial coexistem, só um botão "Tentar de novo" fica visível (padrão de `day-detail.tsx:60`).
**Where**: `src/features/diary/components/progression-list.tsx`
**Depends on**: T33
**Reuses**: o que já existe na feature
**Requirement**: DIARY-33, DIARY-36
**Test file**: tests/diary/progression-list.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] Teste vermelho primeiro: com cópia guardada e falha parcial há exatamente um botão "Tentar de novo"
- [x] Sem falha parcial, o selo mantém o seu botão; sem cópia, o botão da falha parcial segue como está
- [x] Mutação rápida: reexibir o botão duplicado faz o teste cair
- [x] Gate (quick): `npx jest <test files> && npm run typecheck && npx eslint <files changed>`
- [x] Commit atômico feito, sem push

**Tests**: component
**Gate**: quick
**Commit**: `fix(diary): show a single retry in the progression`
**Status**: Done

---

### T35: Testes que faltavam

**What**: Indicador de carregamento da progressão (DIARY-34), ausência de carga em logs e mensagens de erro (DIARY-26) e botão "Voltar" em `diario/[date]`.
**Where**: `tests/diary/progression-list.test.tsx`, `tests/routes/diario-date.test.tsx`
**Depends on**: T34
**Reuses**: o que já existe na feature
**Requirement**: DIARY-34, DIARY-26
**Test file**: tests/diary/progression-list.test.tsx, tests/routes/diario-date.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] O `ActivityIndicator` aparece enquanto as sessões carregam
- [x] Espiões de `console.*` não recebem o texto da carga e o erro exibido não o contém
- [x] "Voltar" volta quando há histórico e leva a `/diario` quando não há
- [x] Gate (quick): `npx jest <test files> && npm run typecheck && npx eslint <files changed>`
- [x] Commit atômico feito, sem push

**Tests**: component, integration
**Gate**: quick
**Commit**: `test(diary): cover loading, log hygiene and back button`
**Status**: Done

---

### T36: Aviso do worker eliminado

**What**: Limpar o `QueryClient` no `afterEach` dos testes do diário que o criam, para não restarem timers do TanStack.
**Where**: `tests/routes/diario-index.test.tsx`, `tests/routes/diario-date.test.tsx`, `tests/diary/use-progression.test.tsx`, `tests/diary/use-diary-queries.test.tsx` e demais do diário
**Depends on**: T35
**Reuses**: o que já existe na feature
**Requirement**: Higiene de testes (validação)
**Test file**: os arquivos acima

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [x] `client.clear()` no `afterEach` de cada teste do diário que cria `QueryClient`
- [x] Causa do aviso: a espera de 1 s de uma consulta com falha repetível (`shouldRetry`) mantém um timer real vivo depois do teste e `clear()` não a cancela; `tests/support/unref-query-timers.ts` torna esses timers não bloqueantes nos testes do diário (sem mudar o que cada teste afirma)
- [x] `npm test -- --silent` três vezes sem "A worker process has failed to exit gracefully" (ou causa investigada e reportada, sem enfraquecer testes)
- [x] Gate (full): `npm run typecheck && npm run lint && npm test`
- [x] Commit atômico feito, sem push

**Tests**: none
**Gate**: full
**Commit**: `test(diary): clear query clients after each test`
**Status**: Done

---

### T37: Decisões omissas registradas no spec

**What**: Registrar em Assumptions as decisões aceitas que o spec não cobria.
**Where**: `.specs/features/diary-history/spec.md`
**Depends on**: T36
**Reuses**: o que já existe na feature
**Requirement**: DIARY-10, DIARY-22, DIARY-30, DIARY-36
**Test file**: none

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Assumptions registra: resumo do mês, idade do selo na montagem, atividade sem FC (a confirmar com o usuário), zona fora de 0-5 oculta, ordem das mensagens vazias, botão "Voltar", DIARY-30 por treino
- [ ] Redação "ciclo" de DIARY-30 ajustada para treino
- [ ] Gate Build completo: `npm run typecheck && npm run lint && npm test`
- [ ] Gate (full): `npm run typecheck && npm run lint && npm test`
- [ ] Commit atômico feito, sem push

**Tests**: none
**Gate**: full
**Commit**: `docs(diary): record the accepted silent decisions`
**Status**: Pending

---
