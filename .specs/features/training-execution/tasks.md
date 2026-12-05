# Execução de Treino (training-execution) — Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, adequacy review, Verifier, discrimination sensor).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/training-execution/design.md`
**Spec**: `.specs/features/training-execution/spec.md`
**Status**: Approved

---

## Test Coverage Matrix

> Generated from codebase, project guidelines and spec - confirm before Execute. Guidelines found: `CLAUDE.md` ("Run typecheck, lint and tests before declaring a task done"; tests in `tests/`; `@/` maps to `src/`), `AGENTS.md` (check Expo SDK 58 docs before using an API from memory), `jest.config.js` (preset `jest-expo`, `testMatch: tests/**/*.test.ts?(x)`, no coverage threshold), `package.json` scripts. The 494 existing tests of `mobile-auth` are the floor and the style reference (fake Axios adapter, `renderRouter`, captured console).

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Domínio puro (`features/training/domain`, `outbox/backoff`, `outbox/classify`) | unit | All branches; 1:1 to spec ACs; every listed edge case | `tests/training/*.test.ts` | `npx jest tests/training` |
| Repositórios e migração (`services/local-store`) | unit | Key query paths and error paths against real SQL (`sql.js` behind the `LocalDb` port); user scoping on every function | `tests/local-store/*.test.ts` | `npx jest tests/local-store` |
| Endpoints (`services/endpoints/diary.ts`) | unit | Request shape, schema accept/reject, status mapping; fake Axios adapter | `tests/api/diary-endpoints.test.ts` | `npx jest tests/api` |
| Outbox engine e hooks (`outbox/*`, `queries`, `draft-store`, `use-*`) | unit | All branches; fake clock and fake send; ordering, coalescing, retry and pause; hooks via `renderHook` | `tests/training/*.test.ts(x)` | `npx jest tests/training` |
| Componentes (`features/training/components`, `home-placeholder`) | component | Rendered text, accessibility props, interaction per AC; no hard-coded colors | `tests/training/*.test.tsx`, `tests/auth/*.test.tsx` | `npx jest tests/training tests/auth` |
| Rotas (`src/app/**`) | integration | `renderRouter` with the real route files and a neutral root layout (as in `mobile-auth`), happy path plus each listed state and error | `tests/routes/*.test.tsx` | `npx jest tests/routes` |
| Cross-cutting (jornadas, higiene) | integration | Whole flows with `sql.js`, fake adapter and captured console; the Success Criteria of the spec | `tests/integration/*.test.ts(x)` | `npx jest tests/integration` |
| Tipos, docs, config | none | - (build gate only) | - | build gate only |

New devDependency: `sql.js` (T4), installed with `npm install -D sql.js`; it runs the real SQLite engine in Jest. Test support files (`tests/support/*.ts`) are created by the first task that needs them. Time-derived values use jest fake timers or an injected clock. Security- and state-critical tests must fail against a deliberate mutation (the Verifier's discrimination sensor; the author checks the ones for TRAIN-26, TRAIN-36 and TRAIN-38).

## Gate Check Commands

> Generated from `package.json` and `jest.config.js` - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After tasks with unit/component tests | `npx jest <task test files> && npm run typecheck && npx eslint <files created or changed by the task>` |
| Full | After route and integration tasks and phase ends | `npm run typecheck && npm run lint && npm test` |
| Build | After the last task of the feature and tasks without tests | `npm run typecheck && npm run lint && npm test && npx expo-doctor` |

Global rule: `npm test` (the whole suite) stays green at the end of every task; a task never deletes or weakens an existing test. Before T1, one housekeeping commit (not a task) approves the plan: `docs(training-execution): approve the task plan`.

---

## Execution Plan

Phases run in order; tasks inside a phase run in order. Each diagram starts with the last task of the previous phase to show the cross-phase link.

### Phase 1: Preparação e armazenamento local

```
T1 → T2 → T3 → T4 → T5
```

### Phase 2: Domínio puro

```
T5 → T6 → T7 → T8 → T9 → T10
```

### Phase 3: Repositórios locais

```
T10 → T11 → T12 → T13 → T14 → T15
```

### Phase 4: Endpoints do diário

```
T15 → T16 → T17 → T18 → T19
```

### Phase 5: Fila de envio (outbox)

```
T19 → T20 → T21 → T22 → T23 → T24 → T25 → T26
```

### Phase 6: Leitura, rascunho e descanso

```
T26 → T27 → T28 → T29 → T30 → T31 → T32
```

### Phase 7: Sair e agendar

```
T32 → T33 → T34 → T35 → T36
```

### Phase 8: Telas de execução

```
T36 → T37 → T38 → T39 → T40 → T41 → T42 → T43 → T44 → T45 → T46
```

### Phase 9: Telas de treinos

```
T46 → T47 → T48 → T49 → T50 → T51 → T52 → T53
```

### Phase 10: Integração e fechamento

```
T53 → T54 → T55 → T56 → T57 → T58
```

---

## Task Breakdown

### T1: Mover `use-countdown` para `src/hooks`

**What**: Mover o hook sem mudar o comportamento e atualizar os imports e o caminho do teste.
**Where**: `src/hooks/use-countdown.ts`
**Depends on**: None
**Reuses**: `src/features/auth/use-countdown.ts`, `tests/auth/use-countdown.test.tsx`
**Requirement**: TRAIN-46, TRAIN-50
**Test file**: tests/hooks/use-countdown.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `src/features/auth/use-countdown.ts` deixa de existir (`git mv`) e nenhum import aponta para o caminho antigo
- [ ] O teste existente roda no caminho novo com as mesmas asserções (inclui o caso `toBe(59)` de relógio, não de ticks)
- [ ] `npm run typecheck && npm test` verdes
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: full
**Commit**: `refactor(auth): move useCountdown to shared hooks`
**Status**: Pending

---

### T2: Helper `parse` de respostas compartilhado

**What**: Extrair `parse(schema, data)` de `auth.ts` para um módulo reutilizável que lança `invalid_response`.
**Where**: `src/services/endpoints/parse.ts`
**Depends on**: T1
**Reuses**: função local de `src/services/endpoints/auth.ts`
**Requirement**: TRAIN-01
**Test file**: tests/api/parse.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `parse` devolve o dado validado e lança `AppApiError('invalid_response')` sem carregar o corpo recebido (nem na mensagem nem em propriedades)
- [ ] `auth.ts` importa o helper e os testes de `tests/api/auth-endpoints.test.ts` seguem verdes
- [ ] Gate: `npx jest tests/api && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `refactor(api): share the response parse helper`
**Status**: Pending

---

### T3: Porta `LocalDb` e tipos das linhas

**What**: Definir a interface do banco local e os tipos das três tabelas.
**Where**: `src/services/local-store/local-db.ts`
**Depends on**: T2
**Reuses**: design.md (Components: LocalDb)
**Requirement**: TRAIN-16
**Test file**: none

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Exporta `LocalDb` (`run`, `all`, `first`, `transaction`) e os tipos `DraftRow`, `OutboxRow`, `CachedResponseRow`
- [ ] Sem dependência de `expo-sqlite` neste arquivo
- [ ] `npm run typecheck && npm run lint` verdes
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: none
**Gate**: build
**Commit**: `feat(training): add the local database port`
**Status**: Pending

---

### T4: Migração v1 e adaptador SQLite dos testes

**What**: Criar o DDL das tabelas `drafts`, `outbox` e `response_cache` e o adaptador `sql.js` que implementa `LocalDb` nos testes.
**Where**: `src/services/local-store/migrations.ts`
**Depends on**: T3
**Reuses**: DDL do `design.md`; `sql.js` como devDependency (`npm install -D sql.js`)
**Requirement**: TRAIN-16, TRAIN-18
**Test file**: tests/local-store/migrations.test.ts; novo `tests/support/sqlite-db.ts`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `migrate(db)` cria as três tabelas com as chaves primárias `(user_id, schedule_id, exercise_id)` e `(user_id, key)` e define `PRAGMA user_version = 1`
- [ ] Executar `migrate` duas vezes não altera nada nem falha
- [ ] `outbox.status` rejeita valores fora de `pending`, `sending`, `attention` (CHECK)
- [ ] O adaptador de `tests/support/sqlite-db.ts` executa SQL real e implementa `transaction` com commit e rollback; um teste prova o rollback
- [ ] Gate: `npx jest tests/local-store && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add the local database schema`
**Status**: Pending

---

### T5: Adaptador `expo-sqlite` e abertura do banco

**What**: Implementar `ExpoSqliteDb` sobre `openDatabaseAsync` com `withExclusiveTransactionAsync` e `openLocalDb()` memoizado.
**Where**: `src/services/local-store/expo-sqlite-db.ts`
**Depends on**: T4
**Reuses**: API verificada em `node_modules/expo-sqlite/build/SQLiteDatabase.d.ts`
**Requirement**: TRAIN-16, TRAIN-19
**Test file**: tests/local-store/expo-sqlite-db.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Com `expo-sqlite` simulado por `sql.js`, `run`, `all`, `first` e `transaction` devolvem o mesmo resultado da suíte do adaptador de teste
- [ ] `openLocalDb()` abre `evofit.db`, ativa WAL, roda `migrate` e devolve a mesma instância em chamadas seguintes
- [ ] Uma falha de escrita dentro de `transaction` desfaz tudo e propaga o erro
- [ ] Gate: `npx jest tests/local-store && npm run typecheck && npx eslint src/services/local-store`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add the expo-sqlite adapter`
**Status**: Pending

---

### T6: Séries e pré-preenchimento de carga

**What**: Criar `isPyramid`, `setCount` e `prefillLoads`.
**Where**: `src/features/training/domain/loads.ts`
**Depends on**: T5
**Reuses**: algoritmo da web (`frontend/app/diary/page.tsx`, funções de pirâmide)
**Requirement**: TRAIN-05, TRAIN-06
**Test file**: tests/training/loads.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `isPyramid('15-12-10')` é verdadeiro; `'12'`, `'10-12'` com 2 valores é pirâmide e `null` é falso (regra: 2 ou mais valores separados por `-`)
- [ ] `setCount` devolve o número de valores da pirâmide, senão `planned_sets`, senão 1; `planned_sets` 0 ou nulo dá 1
- [ ] `prefillLoads('10-20-30kg', ex)` dá `['10','20','30']`; `'40'` repete em todas as séries; contagem diferente dá vazios; `''` ou `null` dá vazios
- [ ] Gate: `npx jest tests/training/loads.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): derive sets and prefill loads`
**Status**: Pending

---

### T7: Validação e passo da carga

**What**: Criar `validateLoad` e `stepLoad`.
**Where**: `src/features/training/domain/loads.ts`
**Depends on**: T6
**Reuses**: O arquivo e os testes da tarefa anterior
**Requirement**: TRAIN-07, TRAIN-08
**Test file**: tests/training/loads.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `validateLoad` aceita `''`, `'0'`, `'999'`, `'42.5'`, `'42,5'` (devolve `'42.5'`) e rejeita `'-1'`, `'1000'`, `'42.55'`, `'abc'`, `'1e3'`
- [ ] `stepLoad('40', 2.5)` dá `'42.5'`; `stepLoad('0', -2.5)` dá `'0'`; `stepLoad('998', 2.5)` dá `'999'`; `stepLoad('', 2.5)` dá `'2.5'`
- [ ] Gate: `npx jest tests/training/loads.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): validate and step loads`
**Status**: Pending

---

### T8: Carga enviada ao servidor

**What**: Criar `buildPayload` com `actual_weight`, `sets_completed`, `reps_completed` e `notes`.
**Where**: `src/features/training/domain/payload.ts`
**Depends on**: T7
**Reuses**: contrato de `POST /diary/exercise-executions`
**Requirement**: TRAIN-13
**Test file**: tests/training/payload.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Pirâmide com `['40','42.5','45']` gera `actual_weight: '40-42.5-45kg'`; valor único gera `'40'`; sem carga gera `''`
- [ ] `sets_completed` é o número de séries marcadas; `reps_completed` é `planned_reps` (ou `null`); `notes` é sempre `null`; `schedule_id` e `exercise_id` vão no corpo
- [ ] Pirâmide com entradas vazias gera `''` e não `'--kg'`
- [ ] Gate: `npx jest tests/training/payload.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): build the execution payload`
**Status**: Pending

---

### T9: Tempo de descanso a partir de `details`

**What**: Criar `parseRestSeconds`.
**Where**: `src/features/training/domain/rest.ts`
**Depends on**: T8
**Reuses**: exemplo do contrato: `4 Séries, 15-12-10 repetições, 45seg de Descanso`
**Requirement**: TRAIN-44
**Test file**: tests/training/rest.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `'... 45seg de Descanso'` dá 45; `'60 seg'` e `'60SEG'` dão 60; sem o trecho, `null`; `0seg` dá `null`; `details` nulo dá `null`
- [ ] Gate: `npx jest tests/training/rest.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): parse the rest time from details`
**Status**: Pending

---

### T10: Estado derivado do exercício

**What**: Criar `exerciseStatus`, sem booleano ligado ao toque.
**Where**: `src/features/training/domain/exercise-status.ts`
**Depends on**: T9
**Reuses**: tabela de estado derivado do `design.md`
**Requirement**: TRAIN-15, TRAIN-27
**Test file**: tests/training/exercise-status.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Linha no outbox decide: `pending`, `sending` ou `attention`
- [ ] Sem outbox: `saved_version > 0` e `dirty = 0` dá `saved`; senão `not_done`
- [ ] `dirty = 1` sobre um exercício salvo dá `not_done` (TRAIN-15) e nunca `saved`
- [ ] Rascunho concluído sem confirmação do servidor nunca dá `saved`
- [ ] Gate: `npx jest tests/training/exercise-status.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): derive the exercise status`
**Status**: Pending

---

### T11: Repositório de rascunhos

**What**: Criar leitura e escrita de rascunhos por usuário e a limpeza por retenção.
**Where**: `src/services/local-store/drafts-repo.ts`
**Depends on**: T10
**Reuses**: `LocalDb` e adaptador de teste
**Requirement**: TRAIN-16, TRAIN-17, TRAIN-18, TRAIN-23
**Test file**: tests/local-store/drafts-repo.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `upsert` grava e `get(userId, scheduleId)` devolve só as linhas desse usuário; outro `user_id` nunca aparece (TRAIN-18)
- [ ] `markSaved` define `saved_version` e `dirty = 0` somente quando a versão informada é a concluída
- [ ] `purgeConfirmedOlderThan(userId, '2026-12-04')` apaga só rascunhos com `saved_version = concluded_version` e `workout_date` mais de 7 dias antes; pendentes e atenção ficam (TRAIN-23)
- [ ] Falha do banco propaga o erro (insumo de TRAIN-19)
- [ ] Gate: `npx jest tests/local-store/drafts-repo.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add the drafts repository`
**Status**: Pending

---

### T12: Fila: enfileirar com coalescência

**What**: Criar `enqueue` do outbox com `version` e a regra do item em voo.
**Where**: `src/services/local-store/outbox-repo.ts`
**Depends on**: T11
**Reuses**: design.md (Coalescência e ordem)
**Requirement**: TRAIN-24, TRAIN-33
**Test file**: tests/local-store/outbox-repo.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Dois `enqueue` da mesma chave deixam uma linha só, com o payload mais novo e `version` incrementada (TRAIN-24)
- [ ] Se a linha está `sending`, o `enqueue` mantém `sending` e `sent_version`, e só muda payload e `version`
- [ ] Chaves de usuários diferentes não se misturam
- [ ] Gate: `npx jest tests/local-store/outbox-repo.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): enqueue outbox items with coalescing`
**Status**: Pending

---

### T13: Fila: transições de envio

**What**: Criar `nextDue`, `markSending`, `markRetry`, `markAttention`, `requeue`, `remove`, `countUnsent` e `resetSendingToPending`.
**Where**: `src/services/local-store/outbox-repo.ts`
**Depends on**: T12
**Reuses**: O arquivo e os testes da tarefa anterior
**Requirement**: TRAIN-28, TRAIN-29, TRAIN-30, TRAIN-34, TRAIN-39
**Test file**: tests/local-store/outbox-repo.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `nextDue(userId, now)` devolve o item `pending` mais antigo com `next_attempt_at <= now`, nunca `sending` nem `attention`
- [ ] `markRetry` grava `attempts` e `next_attempt_at`; `markAttention` grava `last_status` e tira o item da fila automática; `requeue` volta a `pending` com `attempts = 0`
- [ ] `remove(key, version)` só apaga se a versão atual é a informada; versão mais nova mantém o item como `pending` com `attempts = 0` (TRAIN-33)
- [ ] `resetSendingToPending(userId)` converte `sending` em `pending` (TRAIN-34); `countUnsent` conta `pending`, `sending` e `attention` do usuário
- [ ] Gate: `npx jest tests/local-store/outbox-repo.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add outbox state transitions`
**Status**: Pending

---

### T14: Repositório de respostas guardadas

**What**: Criar `put` e `get` de `response_cache` por usuário e chave.
**Where**: `src/services/local-store/response-cache-repo.ts`
**Depends on**: T13
**Reuses**: `LocalDb`
**Requirement**: TRAIN-21, TRAIN-22
**Test file**: tests/local-store/response-cache-repo.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `put` substitui a resposta da mesma chave e atualiza `fetched_at`; `get` devolve `{ body, fetchedAt }` ou `null`
- [ ] Respostas de outro `user_id` nunca são devolvidas
- [ ] Corpo guardado volta idêntico depois de JSON
- [ ] Gate: `npx jest tests/local-store/response-cache-repo.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add the response cache repository`
**Status**: Pending

---

### T15: Apagar dados por usuário

**What**: Criar `eraseUser`, `purgeOtherUsers` e `eraseResponseCache` numa transação.
**Where**: `src/services/local-store/user-data.ts`
**Depends on**: T14
**Reuses**: repositórios de rascunhos, fila e respostas guardadas
**Requirement**: TRAIN-36, TRAIN-42, TRAIN-43
**Test file**: tests/local-store/user-data.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `eraseUser(u)` apaga rascunhos, fila e respostas de `u` e mantém as de outros
- [ ] `purgeOtherUsers(u)` apaga tudo que não é de `u` nas três tabelas
- [ ] `eraseResponseCache(u)` apaga só `response_cache` de `u`
- [ ] Uma falha no meio desfaz a operação inteira (transação)
- [ ] Gate: `npx jest tests/local-store && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: full
**Commit**: `feat(training): erase local data per user`
**Status**: Pending

---

### T16: Treino do dia: schema e chamada

**What**: Criar `dayExercisesSchema` e `getDayExercises(date)`.
**Where**: `src/services/endpoints/diary.ts`
**Depends on**: T15
**Reuses**: `src/services/endpoints/auth.ts` (padrão), `parse`
**Requirement**: TRAIN-01, TRAIN-03, TRAIN-04
**Test file**: tests/api/diary-endpoints.test.ts; adaptador `tests/support/fake-adapter.ts`

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `GET /diary/exercises/2026-12-04` sem `google_id` na URL; a resposta do contrato é validada e campos extras são ignorados
- [ ] Campo obrigatório ausente ou de tipo errado vira `AppApiError('invalid_response')`
- [ ] 404 vira `AppApiError('http', status 404)`
- [ ] `last_session_weight` e `urls` nulos são aceitos
- [ ] Gate: `npx jest tests/api/diary-endpoints.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add the day exercises endpoint`
**Status**: Pending

---

### T17: Enviar execução do exercício

**What**: Criar `postExecution(payload)` que trata qualquer 2xx como confirmação sem ler o corpo.
**Where**: `src/services/endpoints/diary.ts`
**Depends on**: T16
**Reuses**: O arquivo e os testes da tarefa anterior
**Requirement**: TRAIN-13, TRAIN-26
**Test file**: tests/api/diary-endpoints.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `POST /diary/exercise-executions` envia exatamente `{schedule_id, exercise_id, actual_weight, sets_completed, reps_completed, notes}`
- [ ] Resposta 200 com corpo vazio ou inesperado resolve sem erro
- [ ] 400, 404, 422, 408, 429 (com `Retry-After`) e 500 chegam como `AppApiError` com o `status` correto; falha de rede chega como `network`
- [ ] Gate: `npx jest tests/api/diary-endpoints.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add the execution upsert endpoint`
**Status**: Pending

---

### T18: Ciclos e treinos disponíveis

**What**: Criar `getCycleTrainings()` e `getAvailableTrainings(date)` com seus schemas.
**Where**: `src/services/endpoints/diary.ts`
**Depends on**: T17
**Reuses**: O arquivo e os testes da tarefa anterior
**Requirement**: TRAIN-52, TRAIN-57
**Test file**: tests/api/diary-endpoints.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `getCycleTrainings` valida a lista `{cycle_id, cycle_name, start_date, end_date, trainings:[{template_id, name, level, frequency, exercise_count, scheduled_count}]}` e aceita lista vazia
- [ ] `getAvailableTrainings('2026-12-04')` envia `date` como parâmetro e valida `scheduled_template_id` e `scheduled_cycle_id` nulos ou numéricos
- [ ] Corpo fora do schema vira `invalid_response`
- [ ] Gate: `npx jest tests/api/diary-endpoints.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add cycle and availability endpoints`
**Status**: Pending

---

### T19: Agendar treino

**What**: Criar `scheduleTraining` com o corpo `{training_date, template_id, cycle_id}`.
**Where**: `src/services/endpoints/diary.ts`
**Depends on**: T18
**Reuses**: O arquivo e os testes da tarefa anterior
**Requirement**: TRAIN-58, TRAIN-60, TRAIN-61
**Test file**: tests/api/diary-endpoints.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Envia `POST /diary/calendar/schedule` com o corpo exato do contrato e valida `schedule_id` e `training_date` na resposta
- [ ] 409 e 400 chegam como `AppApiError('http')` com o `status` correspondente
- [ ] Gate: `npx jest tests/api && npm run typecheck && npx eslint src/services/endpoints`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: full
**Commit**: `feat(training): add the schedule endpoint`
**Status**: Pending

---

### T20: Espera entre tentativas

**What**: Criar `delayFor(attempts)`.
**Where**: `src/features/training/outbox/backoff.ts`
**Depends on**: T19
**Reuses**: design.md (Outbox engine)
**Requirement**: TRAIN-28
**Test file**: tests/training/backoff.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `delayFor` devolve 5, 15, 45, 120 e 300 segundos (em ms) para `attempts` 0 a 4 e 300 s dali em diante
- [ ] Valor negativo ou não inteiro cai em 5 s
- [ ] Gate: `npx jest tests/training/backoff.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add the retry delay schedule`
**Status**: Pending

---

### T21: Classificar falhas de envio

**What**: Criar `classify(error)` que devolve `retry`, `attention` ou `pause`.
**Where**: `src/features/training/outbox/classify.ts`
**Depends on**: T20
**Reuses**: `AppApiError` (`src/services/api/errors.ts`)
**Requirement**: TRAIN-28, TRAIN-29, TRAIN-32
**Test file**: tests/training/classify.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `network`, `http` 408, 429 e 5xx dão `retry` (429 devolve também `retryAfter`)
- [ ] `http` 400, 404, 422 e outro 4xx diferente de 401, 408 e 429 dão `attention`
- [ ] `session_expired` dá `pause`; `invalid_response` e erro desconhecido dão `retry`
- [ ] Gate: `npx jest tests/training/classify.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): classify outbox send failures`
**Status**: Pending

---

### T22: Motor: laço de envio

**What**: Criar `createOutbox` com `start`, `stop`, `kick`, laço sequencial e sucesso 2xx.
**Where**: `src/features/training/outbox/engine.ts`
**Depends on**: T21
**Reuses**: padrão de efeitos injetados de `createSessionManager`; repositórios de rascunhos, fila e respostas guardadas
**Requirement**: TRAIN-25, TRAIN-26, TRAIN-33
**Test file**: tests/training/outbox-engine.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Envia um item por vez na ordem de `enqueued_at` e nunca dois pedidos da mesma chave ao mesmo tempo
- [ ] Em 2xx, remove o item e grava `saved_version` com a versão enviada; o estado só vira `saved` depois disso
- [ ] Se o item foi reenfileirado durante o voo, o exercício não fica salvo e o item volta a `pending` com `attempts = 0`
- [ ] Sem rede (`isOnline() === false`) nada é enviado; `kick()` ao voltar a rede retoma
- [ ] Gate: `npx jest tests/training/outbox-engine.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add the outbox send loop`
**Status**: Pending

---

### T23: Motor: falhas, pausa e retomada

**What**: Aplicar `classify` e `delayFor` no laço, retomar `sending` ao iniciar e pausar sem perder itens.
**Where**: `src/features/training/outbox/engine.ts`
**Depends on**: T22
**Reuses**: O arquivo e os testes da tarefa anterior
**Requirement**: TRAIN-28, TRAIN-29, TRAIN-32, TRAIN-34, TRAIN-37
**Test file**: tests/training/outbox-engine.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `retry` grava `attempts + 1` e `next_attempt_at` com `delayFor`; 429 usa o maior entre a espera e `retryAfter`; o relógio injetado prova 5 s, 15 s e 45 s
- [ ] `attention` marca o item e não o reenvia sozinho
- [ ] `pause` devolve o item a `pending` sem contar tentativa e para o laço até o próximo `start`
- [ ] `start(userId)` volta itens `sending` a `pending` e só envia itens desse usuário; `stop()` mantém tudo no banco (TRAIN-37)
- [ ] Gate: `npx jest tests/training/outbox-engine.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): handle outbox failures and resume`
**Status**: Pending

---

### T24: Motor: enviar agora e observar

**What**: Criar `flushNow(timeoutMs)` e `subscribe`.
**Where**: `src/features/training/outbox/engine.ts`
**Depends on**: T23
**Reuses**: O arquivo e os testes da tarefa anterior
**Requirement**: TRAIN-40
**Test file**: tests/training/outbox-engine.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `flushNow` envia os itens devidos ignorando a espera e resolve com `{ remaining }` quando a fila esvazia ou o prazo termina
- [ ] Sem rede, `flushNow` resolve de imediato com a contagem atual
- [ ] `subscribe` avisa cada mudança de estado e devolve a função que cancela
- [ ] Gate: `npx jest tests/training/outbox-engine.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add flush and subscription to the outbox`
**Status**: Pending

---

### T25: Conectividade

**What**: Criar `useIsOnline` e `startConnectivity` sobre NetInfo e AppState.
**Where**: `src/features/training/connectivity.ts`
**Depends on**: T24
**Reuses**: mock `@react-native-community/netinfo/jest/netinfo-mock.js`; cuidado com `AppState` de `use-countdown`
**Requirement**: TRAIN-28, TRAIN-35
**Test file**: tests/training/connectivity.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Online é `isConnected === true` e `isInternetReachable !== false`
- [ ] Ao voltar a conexão e ao voltar ao primeiro plano, `outbox.kick()` é chamado uma vez
- [ ] `startConnectivity` devolve a função que cancela as duas assinaturas
- [ ] Gate: `npx jest tests/training/connectivity.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): track connectivity for the outbox`
**Status**: Pending

---

### T26: Composição do outbox e ligação com a sessão

**What**: Montar o outbox real e ligá-lo à store da sessão: ao autenticar, purgar outros usuários e iniciar; ao anonimizar, parar.
**Where**: `src/features/training/outbox/index.ts`
**Depends on**: T25
**Reuses**: `sessionManager.store`, `openLocalDb`, `postExecution`, `userData`
**Requirement**: TRAIN-18, TRAIN-36, TRAIN-37
**Test file**: tests/training/outbox-session.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Ao autenticar o usuário B com dados do usuário A no banco, os dados de A são apagados antes de o outbox iniciar para B (TRAIN-36)
- [ ] Ao terminar a sessão por `expired` ou `trainer`, o outbox para e as linhas continuam no banco (TRAIN-37)
- [ ] Quando o mesmo usuário entra de novo, a fila dele volta a ser enviada
- [ ] Nenhuma linha de outro `user_id` é lida ou enviada (TRAIN-18)
- [ ] Gate: `npx jest tests/training && npm run typecheck && npm run lint`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: full
**Commit**: `feat(training): wire the outbox to the session`
**Status**: Pending

---

### T27: Consulta do treino do dia com fallback

**What**: Criar `useDayExercises(date)`: rede, grava no cache, cai para o cache se a rede falhar.
**Where**: `src/features/training/queries.ts`
**Depends on**: T26
**Reuses**: `queryClient`, `response-cache-repo`, `getDayExercises`
**Requirement**: TRAIN-01, TRAIN-02, TRAIN-03, TRAIN-21, TRAIN-22
**Test file**: tests/training/use-day-exercises.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Data fora de `YYYY-MM-DD` resolve `invalid` sem chamar a API (TRAIN-02)
- [ ] Com rede, devolve `source: 'network'` e grava a resposta no cache do usuário atual
- [ ] Rede fora do ar com cache devolve `source: 'cache'` e `fetchedAt`; sem cache devolve o erro `network` (TRAIN-22)
- [ ] 404 resolve `none` e não grava cache; `networkMode: 'always'` está configurado
- [ ] Gate: `npx jest tests/training/use-day-exercises.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): read the day workout with offline fallback`
**Status**: Pending

---

### T28: Ciclos e pré-carga de hoje

**What**: Criar `useCycleTrainings`, `useAvailableTrainings` e `prefetchToday`.
**Where**: `src/features/training/queries.ts`
**Depends on**: T27
**Reuses**: O arquivo e os testes da tarefa anterior
**Requirement**: TRAIN-20, TRAIN-52, TRAIN-54, TRAIN-55, TRAIN-56
**Test file**: tests/training/use-cycle-trainings.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `prefetchToday(userId)` busca o treino de hoje, grava no cache e ignora o 404 sem erro
- [ ] `useCycleTrainings` com rede devolve a lista nova; sem rede e com cache devolve a lista guardada com `fetchedAt`; sem rede e sem cache devolve erro
- [ ] Lista vazia resolve `empty` (TRAIN-54)
- [ ] Gate: `npx jest tests/training && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): read cycles and prefetch today`
**Status**: Pending

---

### T29: Rascunho: carga e séries

**What**: Criar a store do rascunho com restauração, `setLoad`, `stepLoad` e `toggleSet` que gravam no SQLite antes de atualizar a tela.
**Where**: `src/features/training/draft-store.ts`
**Depends on**: T28
**Reuses**: Zustand; `drafts-repo`; `expo-haptics`
**Requirement**: TRAIN-09, TRAIN-16, TRAIN-17, TRAIN-19
**Test file**: tests/training/draft-store.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Cada alteração chama o repositório antes de o estado em memória mudar (ordem verificada)
- [ ] Ao abrir o mesmo `schedule_id`, cargas, séries marcadas e conclusões do banco sobrepõem os dados do servidor
- [ ] `toggleSet` aciona uma vibração curta e uma falha da vibração não impede a marcação
- [ ] Falha de escrita define `saveError = 'Não foi possível guardar no aparelho. Não feche o app.'` e não marca pendente de envio (TRAIN-19)
- [ ] Gate: `npx jest tests/training/draft-store.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): persist the workout draft`
**Status**: Pending

---

### T30: Rascunho: concluir, repetir e descartar

**What**: Criar `conclude`, `retry` e `discard`.
**Where**: `src/features/training/draft-store.ts`
**Depends on**: T29
**Reuses**: `outbox`
**Requirement**: TRAIN-12, TRAIN-14, TRAIN-15, TRAIN-30, TRAIN-31
**Test file**: tests/training/draft-store.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `conclude` com carga inválida não grava nem enfileira; com cargas válidas grava o rascunho e o item do outbox na mesma transação e chama `kick()`
- [ ] Editar um exercício já salvo marca `dirty` e o tira de `saved`; concluir de novo enfileira a versão nova
- [ ] `retry` volta `attention` a `pending`; `discard` apaga o item e o rascunho do exercício e o deixa `not_done`
- [ ] Quando todos os exercícios estão `saved`, `allSaved` é verdadeiro (TRAIN-14)
- [ ] Gate: `npx jest tests/training/draft-store.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): conclude exercises into the outbox`
**Status**: Pending

---

### T31: Hook do treino aberto

**What**: Criar `useWorkout(date)` que junta consulta, rascunho e estados da tela.
**Where**: `src/features/training/use-workout.ts`
**Depends on**: T30
**Reuses**: `useDayExercises`, draft-store, `exerciseStatus`
**Requirement**: TRAIN-03, TRAIN-10, TRAIN-14, TRAIN-21, TRAIN-22
**Test file**: tests/training/use-workout.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Estados `loading`, `ready`, `none`, `invalid`, `offline-empty` e `error` conforme a consulta
- [ ] `progress` informa concluídos sobre total e o texto "N de M exercícios"; exercícios na ordem de `order`
- [ ] Treino vazio resolve `empty` com "Este treino não tem exercícios."
- [ ] Resposta fora do schema resolve `error` sem dados parciais
- [ ] Gate: `npx jest tests/training/use-workout.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add the workout hook`
**Status**: Pending

---

### T32: Timer de descanso

**What**: Criar `useRestTimer` com contagem pelo instante final, vibração no prazo e tela acesa.
**Where**: `src/features/training/use-rest-timer.ts`
**Depends on**: T31
**Reuses**: `useCountdown`, `expo-keep-awake`, `expo-haptics`
**Requirement**: TRAIN-45, TRAIN-46, TRAIN-47, TRAIN-48, TRAIN-49, TRAIN-50, TRAIN-51
**Test file**: tests/training/use-rest-timer.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `start()` define o instante final; os segundos restantes saem do relógio, não de ticks
- [ ] Ao chegar a 0 com atraso menor que 2 s, vibra uma vez e marca `finished`; se o app voltou ao primeiro plano depois do fim, marca `finished` sem vibrar
- [ ] `skip()` encerra sem vibrar
- [ ] `activateKeepAwakeAsync` roda enquanto há descanso e a tela está em foco, e `deactivateKeepAwake` roda ao terminar, pular, sair da tela e desmontar
- [ ] Nada do timer é gravado no SQLite nem enviado (nenhum acesso aos repositórios)
- [ ] Gate: `npx jest tests/training/use-rest-timer.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: full
**Commit**: `feat(training): add the rest timer`
**Status**: Pending

---

### T33: Portão de saída: lógica

**What**: Criar `inspectBeforeSignOut` e `signOutDiscarding`.
**Where**: `src/features/training/sign-out.ts`
**Depends on**: T32
**Reuses**: `outbox-repo.countUnsent`, `userData`, `sessionManager.end('user')`
**Requirement**: TRAIN-39, TRAIN-42, TRAIN-43
**Test file**: tests/training/sign-out.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `inspectBeforeSignOut` devolve a contagem de itens `pending`, `sending` e `attention` do usuário atual
- [ ] `signOutDiscarding` apaga os dados do usuário e depois chama `sessionManager.end('user')`; se o apagamento falha, a sessão termina mesmo assim
- [ ] Sem pendentes, apaga rascunhos e respostas guardadas e termina a sessão (TRAIN-43)
- [ ] Gate: `npx jest tests/training/sign-out.test.ts && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add the sign-out gate logic`
**Status**: Pending

---

### T34: Portão de saída: diálogo

**What**: Criar `useSignOut` com o diálogo de três ações, com e sem conexão.
**Where**: `src/features/training/use-sign-out.ts`
**Depends on**: T33
**Reuses**: `Alert.alert` (padrão de `home-placeholder.tsx`); `outbox.flushNow`
**Requirement**: TRAIN-39, TRAIN-40, TRAIN-41, TRAIN-42
**Test file**: tests/training/use-sign-out.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Com pendentes e conexão, o diálogo traz a contagem e os botões "Tentar enviar agora", "Sair e descartar" e "Cancelar" e não encerra a sessão
- [ ] "Tentar enviar agora" chama `flushNow(20000)`; se tudo foi confirmado, sai; se restar item, reabre o diálogo com a contagem nova
- [ ] Sem conexão, só "Sair e descartar" e "Cancelar" e o texto "Os N registros não enviados serão perdidos."
- [ ] "Cancelar" mantém a sessão e os dados
- [ ] Sem pendentes, mantém o diálogo atual "Sair da conta?"
- [ ] Gate: `npx jest tests/training/use-sign-out.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): add the sign-out dialog`
**Status**: Pending

---

### T35: Tela inicial usa o portão de saída

**What**: Trocar o `Alert` direto de `home-placeholder.tsx` por `useSignOut`.
**Where**: `src/features/auth/components/home-placeholder.tsx`
**Depends on**: T34
**Reuses**: `useSignOut`
**Requirement**: TRAIN-39, TRAIN-43
**Test file**: tests/auth/home-placeholder.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Sem pendentes, o teste existente de saída continua passando sem alteração de asserções
- [ ] Com um item pendente no banco, tocar em "Sair" abre o novo diálogo e não chama `sessionManager.end`
- [ ] Gate: `npm run typecheck && npm run lint && npm test`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: full
**Commit**: `feat(auth): route sign-out through the training gate`
**Status**: Pending

---

### T36: Agendar: hook

**What**: Criar `useScheduleTraining` com bloqueio de duplo toque e mensagens por status.
**Where**: `src/features/training/use-schedule.ts`
**Depends on**: T35
**Reuses**: `scheduleTraining`, `useIsOnline`, `queryClient`
**Requirement**: TRAIN-58, TRAIN-59, TRAIN-60, TRAIN-61, TRAIN-62, TRAIN-63
**Test file**: tests/training/use-schedule.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Sem conexão devolve "Agendar precisa de internet." sem chamar a API e sem enfileirar
- [ ] 409 dá "Este dia já tem exercícios registrados de outro treino." e 400 dá "Este treino não está disponível nesta data."; nenhum dado local muda
- [ ] Em 2xx invalida `cycle-trainings` e `available` e devolve a data para "Executar agora"
- [ ] Enquanto o pedido está em andamento, um segundo toque não envia outro pedido (TRAIN-63)
- [ ] Gate: `npx jest tests/training/use-schedule.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: full
**Commit**: `feat(training): add the schedule hook`
**Status**: Pending

---

### T37: Selo de estado do exercício

**What**: Criar `StatusBadge` com os cinco estados.
**Where**: `src/features/training/components/status-badge.tsx`
**Depends on**: T36
**Reuses**: tokens de `src/theme`
**Requirement**: TRAIN-27
**Test file**: tests/training/status-badge.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Mostra "Não concluído", "Pendente de envio", "Enviando…", "Salvo no servidor" e "Precisa de atenção" conforme `exerciseStatus`
- [ ] Cores só vêm de `useTheme` (sem hexadecimal no arquivo)
- [ ] "Salvo no servidor" só aparece para `saved`
- [ ] Gate: `npx jest tests/training/status-badge.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): add the exercise status badge`
**Status**: Pending

---

### T38: Check de série

**What**: Criar `SetCheck` acessível.
**Where**: `src/features/training/components/set-check.tsx`
**Depends on**: T37
**Reuses**: `Pressable` e tokens
**Requirement**: TRAIN-09
**Test file**: tests/training/set-check.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `accessibilityRole="checkbox"` com `accessibilityState.checked` e rótulo "Série N"
- [ ] Toque chama `onToggle` uma vez
- [ ] Área de toque de pelo menos 44 pontos
- [ ] Gate: `npx jest tests/training/set-check.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): add the set check`
**Status**: Pending

---

### T39: Entrada de carga

**What**: Criar `LoadEntry` com campo, botões + e − e a mensagem de erro.
**Where**: `src/features/training/components/load-entry.tsx`
**Depends on**: T38
**Reuses**: `TextField` (`src/components/ui`), `validateLoad` e `stepLoad`
**Requirement**: TRAIN-07, TRAIN-08
**Test file**: tests/training/load-entry.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] + e − chamam `onChange` com o valor de `stepLoad`
- [ ] Texto inválido mostra "Informe uma carga válida (0 a 999 kg)." abaixo do campo
- [ ] Campo vazio mostra o rótulo "Peso corporal"
- [ ] Gate: `npx jest tests/training/load-entry.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): add the load entry`
**Status**: Pending

---

### T40: Barra de progresso

**What**: Criar `ProgressBar` com o texto "N de M exercícios".
**Where**: `src/features/training/components/progress-bar.tsx`
**Depends on**: T39
**Reuses**: tokens
**Requirement**: TRAIN-10
**Test file**: tests/training/progress-bar.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Mostra "2 de 5 exercícios" e `accessibilityValue` com mínimo, máximo e atual
- [ ] Largura proporcional; 0 de 0 não quebra
- [ ] Gate: `npx jest tests/training/progress-bar.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): add the progress bar`
**Status**: Pending

---

### T41: Componente do timer

**What**: Criar `RestTimer` com segundos restantes, "Pular descanso" e "Descanso concluído".
**Where**: `src/features/training/components/rest-timer.tsx`
**Depends on**: T40
**Reuses**: `useRestTimer`
**Requirement**: TRAIN-45, TRAIN-47, TRAIN-48
**Test file**: tests/training/rest-timer.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Mostra a contagem enquanto roda e some quando o exercício não tem descanso
- [ ] "Pular descanso" chama `skip`
- [ ] Ao terminar mostra "Descanso concluído"
- [ ] Gate: `npx jest tests/training/rest-timer.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): add the rest timer component`
**Status**: Pending

---

### T42: Links de vídeo

**What**: Criar `VideoLinks` que abre só endereços `https`.
**Where**: `src/features/training/components/video-links.tsx`
**Depends on**: T41
**Reuses**: `expo-web-browser`
**Requirement**: TRAIN-64, TRAIN-65
**Test file**: tests/training/video-links.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Mostra um botão "Ver vídeo" por endereço `https` e abre com `openBrowserAsync`
- [ ] Endereços `http`, `javascript:` e vazios são ignorados e não geram botão
- [ ] Sem `urls` não renderiza nada
- [ ] Gate: `npx jest tests/training/video-links.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): add the video links`
**Status**: Pending

---

### T43: Banner sem conexão

**What**: Criar `OfflineBanner`.
**Where**: `src/features/training/components/offline-banner.tsx`
**Depends on**: T42
**Reuses**: `useIsOnline`
**Requirement**: TRAIN-35
**Test file**: tests/training/offline-banner.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Sem conexão mostra "Sem conexão. Seus registros ficam no aparelho e são enviados quando a conexão voltar."
- [ ] Com conexão não renderiza nada
- [ ] Gate: `npx jest tests/training/offline-banner.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): add the offline banner`
**Status**: Pending

---

### T44: Cartão do exercício

**What**: Criar `ExerciseCard` que junta nome, detalhes, cargas, séries, selo, timer, vídeos e "Concluir exercício".
**Where**: `src/features/training/components/exercise-card.tsx`
**Depends on**: T43
**Reuses**: `StatusBadge`, `SetCheck`, `LoadEntry`, `RestTimer`, `VideoLinks` e `useExerciseDraft`
**Requirement**: TRAIN-04, TRAIN-05, TRAIN-12, TRAIN-13, TRAIN-15
**Test file**: tests/training/exercise-card.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Mostra nome, categoria, `details`, a carga sugerida exatamente como `weight` e, se houver, `last_session_weight` com a data
- [ ] Pirâmide mostra uma entrada de carga por série; sem pirâmide, uma só; o número de checks segue `setCount`
- [ ] "Concluir exercício" fica desabilitado com carga inválida e chama `conclude` com cargas válidas
- [ ] Exercício alterado depois de salvo mostra "Alterado: toque em Concluir"
- [ ] Gate: `npx jest tests/training/exercise-card.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): add the exercise card`
**Status**: Pending

---

### T45: Rota `training/[date]`

**What**: Criar a tela de execução com um exercício por vez, deslizar, "Anterior" e "Próximo" e "Treino concluído".
**Where**: `src/app/training/[date].tsx`
**Depends on**: T44
**Reuses**: `useWorkout`, `ExerciseCard`, `ProgressBar`, `OfflineBanner`
**Requirement**: TRAIN-01, TRAIN-02, TRAIN-03, TRAIN-10, TRAIN-11, TRAIN-14, TRAIN-21, TRAIN-22
**Test file**: tests/routes/training-route.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Estados da tela: carregando, "Nenhum treino agendado para este dia.", "Data inválida.", "Sem conexão e este treino ainda não foi baixado." e "Não foi possível carregar o treino."
- [ ] Dado do cache mostra o selo "Dados de <data e hora>"
- [ ] "Próximo", "Anterior" e o deslizar trocam de exercício sem perder o digitado; ao concluir um exercício avança
- [ ] Quando todos estão salvos mostra "Treino concluído"
- [ ] Parâmetro de rota contém só a data
- [ ] Gate: `npx jest tests/routes/training-route.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: integration
**Gate**: quick
**Commit**: `feat(training): add the workout execution route`
**Status**: Pending

---

### T46: Registrar a rota no guarda de sessão

**What**: Declarar `training/[date]` dentro do `Stack.Protected` autenticado.
**Where**: `src/app/_layout.tsx`
**Depends on**: T45
**Reuses**: padrão de `(tabs)` em `_layout.tsx`
**Requirement**: TRAIN-01
**Test file**: tests/routes/root-layout.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Anônimo que abre `/training/2026-12-04` vai para `/login`; autenticado chega à tela
- [ ] Os testes existentes de `root-layout.test.tsx` seguem verdes sem alterar asserções
- [ ] Gate: `npm run typecheck && npm run lint && npm test`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: integration
**Gate**: full
**Commit**: `feat(training): guard the workout route by session`
**Status**: Pending

---

### T47: Navegação da aba Treinos

**What**: Criar o `Stack` da aba Treinos.
**Where**: `src/app/(tabs)/treinos/_layout.tsx`
**Depends on**: T46
**Reuses**: padrão de `src/app/(auth)/_layout.tsx`
**Requirement**: TRAIN-52
**Test file**: tests/routes/treinos-layout.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Renderiza `Stack` sem cabeçalho nativo e com as telas `index` e `[cycleId]/[templateId]`
- [ ] Gate: `npx jest tests/routes/treinos-layout.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: integration
**Gate**: quick
**Commit**: `feat(training): add the workouts tab stack`
**Status**: Pending

---

### T48: Aba Treinos nas tabs

**What**: Acrescentar a aba "Treinos" com ícone Lucide.
**Where**: `src/app/(tabs)/_layout.tsx`
**Depends on**: T47
**Reuses**: padrão da aba Início
**Requirement**: TRAIN-52
**Test file**: tests/routes/tabs-layout.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Aparecem as abas "Início" e "Treinos" com cores dos tokens
- [ ] O teste de rota existente da aba Início segue verde
- [ ] Gate: `npx jest tests/routes && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: integration
**Gate**: quick
**Commit**: `feat(training): add the workouts tab`
**Status**: Pending

---

### T49: Lista de ciclos e treinos

**What**: Criar `CycleList` com ciclos ativos, treinos e o selo de desatualizado.
**Where**: `src/features/training/components/cycle-list.tsx`
**Depends on**: T48
**Reuses**: `useCycleTrainings`
**Requirement**: TRAIN-52, TRAIN-54, TRAIN-55, TRAIN-56, TRAIN-57
**Test file**: tests/training/cycle-list.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Mostra cada ciclo com seus treinos (nome, nível, frequência)
- [ ] Lista vazia: "Nenhum ciclo ativo. Fale com seu treinador."
- [ ] Dado do cache: selo "Atualizado há <tempo>" e botão "Tentar de novo"; sem cache: "Não foi possível carregar os treinos." e o botão
- [ ] Treino de hoje já agendado mostra "Executar", que abre `training/<hoje>`
- [ ] Gate: `npx jest tests/training/cycle-list.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): add the cycle list`
**Status**: Pending

---

### T50: Rota da lista de treinos

**What**: Criar a tela inicial da aba Treinos.
**Where**: `src/app/(tabs)/treinos/index.tsx`
**Depends on**: T49
**Reuses**: `CycleList`, `OfflineBanner`
**Requirement**: TRAIN-52, TRAIN-57
**Test file**: tests/routes/treinos-index.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Abre a lista com a API simulada e navega ao detalhe com `cycleId` e `templateId` como únicos parâmetros
- [ ] "Executar" do dia leva a `training/<hoje>`
- [ ] Gate: `npx jest tests/routes/treinos-index.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: integration
**Gate**: quick
**Commit**: `feat(training): add the workouts list route`
**Status**: Pending

---

### T51: Escolha do dia

**What**: Criar `DayPicker` com os dias do ciclo a partir de hoje, sem biblioteca de calendário.
**Where**: `src/features/training/components/day-picker.tsx`
**Depends on**: T50
**Reuses**: tokens; datas do ciclo de `cycle-trainings`
**Requirement**: TRAIN-58
**Test file**: tests/training/day-picker.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Lista os dias de hoje até o fim do ciclo (no máximo 14), sem dias antes do início do ciclo
- [ ] Seleciona um dia e informa `onSelect('YYYY-MM-DD')`; hoje vem marcado como "Hoje"
- [ ] Gate: `npx jest tests/training/day-picker.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): add the day picker`
**Status**: Pending

---

### T52: Detalhe do treino e agendamento

**What**: Criar `TrainingDetail` com os metadados e o fluxo de agendar.
**Where**: `src/features/training/components/training-detail.tsx`
**Depends on**: T51
**Reuses**: `useScheduleTraining`, `DayPicker`
**Requirement**: TRAIN-53, TRAIN-58, TRAIN-59, TRAIN-60, TRAIN-61, TRAIN-62, TRAIN-63
**Test file**: tests/training/training-detail.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Mostra nome, nível, frequência, número de exercícios, vezes agendado e o período do ciclo
- [ ] "Agendar" fica desabilitado enquanto o pedido está em andamento
- [ ] Mostra as mensagens de TRAIN-59, 60 e 61 e, em sucesso, oferece "Executar agora" para `training/<data>`
- [ ] Gate: `npx jest tests/training/training-detail.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: component
**Gate**: quick
**Commit**: `feat(training): add the training detail`
**Status**: Pending

---

### T53: Rota do detalhe do treino

**What**: Criar a rota `[cycleId]/[templateId]`.
**Where**: `src/app/(tabs)/treinos/[cycleId]/[templateId].tsx`
**Depends on**: T52
**Reuses**: `TrainingDetail`
**Requirement**: TRAIN-53, TRAIN-62
**Test file**: tests/routes/treinos-detail.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Abre o detalhe do treino certo a partir dos ids; ids inexistentes mostram "Treino não encontrado."
- [ ] Agendar com sucesso e tocar em "Executar agora" navega a `training/<data>`
- [ ] Gate: `npx jest tests/routes && npm run typecheck && npm run lint`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: integration
**Gate**: full
**Commit**: `feat(training): add the training detail route`
**Status**: Pending

---

### T54: Sincronização em segundo plano

**What**: Criar `useTrainingSync` que inicia a conectividade e o outbox e dispara `prefetchToday` ao autenticar e ao voltar ao primeiro plano.
**Where**: `src/features/training/use-training-sync.ts`
**Depends on**: T53
**Reuses**: `startConnectivity`, `outbox`, `prefetchToday`
**Requirement**: TRAIN-20, TRAIN-34, TRAIN-35
**Test file**: tests/training/use-training-sync.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Ao montar com sessão autenticada, inicia o outbox, a conectividade e a pré-carga uma vez
- [ ] Ao desmontar, cancela as assinaturas
- [ ] Pré-carga com 404 não gera erro visível
- [ ] Gate: `npx jest tests/training/use-training-sync.test.tsx && npm run typecheck`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: unit
**Gate**: quick
**Commit**: `feat(training): add the background sync hook`
**Status**: Pending

---

### T55: Montar a sincronização nas tabs

**What**: Chamar `useTrainingSync` no layout das tabs.
**Where**: `src/app/(tabs)/_layout.tsx`
**Depends on**: T54
**Reuses**: `useTrainingSync`
**Requirement**: TRAIN-20, TRAIN-34
**Test file**: tests/routes/tabs-layout.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Entrar na área autenticada inicia o outbox; sair da conta o para
- [ ] Testes das tabs seguem verdes
- [ ] Gate: `npm run typecheck && npm run lint && npm test`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: integration
**Gate**: full
**Commit**: `feat(training): start the sync inside the authenticated tabs`
**Status**: Pending

---

### T56: Jornadas de ponta a ponta

**What**: Cobrir as jornadas: treino offline e envio ao reconectar, reinício do app, sair com pendentes e troca de usuário.
**Where**: `tests/integration/training-journeys.test.tsx`
**Depends on**: T55
**Reuses**: `tests/support/reset-app.ts`, adaptador `sql.js`, `fake-adapter`
**Requirement**: TRAIN-12, TRAIN-24, TRAIN-25, TRAIN-26, TRAIN-34, TRAIN-36, TRAIN-37, TRAIN-39, TRAIN-42
**Test file**: tests/integration/training-journeys.test.tsx

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Sem rede, concluir dois exercícios mostra "Pendente de envio"; ao religar a rede os envios acontecem em ordem e passam a "Salvo no servidor" só depois do 2xx
- [ ] Fechar e reabrir o app com itens pendentes reenvia sem duplicar (upsert por chave)
- [ ] Sair com pendentes e conexão: "Tentar enviar agora" esvazia e sai; sem conexão, "Sair e descartar" apaga os dados locais
- [ ] Usuário B entrando no aparelho de A não vê nem envia dados de A
- [ ] Gate: `npm run typecheck && npm run lint && npm test`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: integration
**Gate**: full
**Commit**: `test(training): cover the workout journeys`
**Status**: Pending

---

### T57: Higiene de logs e de segredos

**What**: Provar que payload, tokens e senha não chegam a logs, cache, rotas nem erros.
**Where**: `tests/integration/training-hygiene.test.ts`
**Depends on**: T56
**Reuses**: `tests/integration/auth-hygiene.test.ts` (padrão de captura de console)
**Requirement**: TRAIN-38
**Test file**: tests/integration/training-hygiene.test.ts

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] Durante concluir, falhar, repetir e enviar, nenhuma saída de console contém token, senha nem o texto de `actual_weight`
- [ ] Parâmetros de rota e chaves de cache de queries não carregam payload nem token
- [ ] Nenhuma linha do SQLite contém access token, refresh token ou senha
- [ ] Gate: `npm run typecheck && npm run lint && npm test`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: integration
**Gate**: full
**Commit**: `test(training): assert no secret reaches logs or storage`
**Status**: Pending

---

### T58: Documentar convenções e status

**What**: Registrar no `CLAUDE.md` as convenções da feature e atualizar o status do projeto.
**Where**: `CLAUDE.md`
**Depends on**: T57
**Reuses**: seção "Architecture conventions" do `CLAUDE.md`
**Requirement**: TRAIN-24, TRAIN-26
**Test file**: none

**Tools**:

- MCP: NONE
- Skill: NONE

**Done when**:

- [ ] `CLAUDE.md` descreve: SQLite com `user_id` (AD-004), outbox por chave, estado "salvo" derivado, `networkMode: 'always'` nas consultas com fallback e o portão de saída
- [ ] A linha de status do projeto cita `training-execution` implementado
- [ ] Gate: `npm run typecheck && npm run lint && npm test && npx expo-doctor`
- [ ] `npm test` stays green with no test deleted or weakened

**Tests**: none
**Gate**: build
**Commit**: `docs(training): record the training conventions and status`
**Status**: Pending

---
