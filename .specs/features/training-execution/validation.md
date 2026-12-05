# training-execution Validation

## Re-verification 2 of 3: training-execution - PASS

**Date**: 2026-12-05
**Diff range**: `329bda8..6c28da4` (d792559 test, 6c28da4 fix + tests). HEAD = 6c28da4.
**Verifier**: independent sub-agent (author != verifier); sensor in a scratch `git worktree` (removed, `git worktree prune` run), real-tree `git status --porcelain` empty before and after.

### A. The two commits against the amended spec

- d792559 adds only `tests/training/payload.test.ts:24-27`: `buildPayload(5, pyramid, ['40','','45'], [true,false,true]).actual_weight` is `'40-45kg'` and `['40','',''] -> '40kg'`. These are the literal examples of TRAIN-13 (`spec.md:96`). Production `src/features/training/domain/payload.ts:20-23` (`filter(Boolean)`, then `join('-')` + `kg`) is unchanged and produces them.
- 6c28da4 changes `src/features/training/use-rest-timer.ts:33` from `>= ON_TIME_MS` to `> ON_TIME_MS` (`ON_TIME_MS = 2000`, line 10), so a rest noticed exactly 2000 ms late vibrates, as TRAIN-50 "até 2 s depois do instante previsto" (`spec.md:185`) says. Tests `tests/training/use-rest-timer.test.tsx:144-168`: at `T0 + 45_000 + 2000` `notify` is called once; at `+ 2001` it is not called; both assert `finished` true. They sit on both sides of the boundary.

### B. Discrimination Sensor (iteration 2)

Method: scratch worktree at 6c28da4 with `node_modules` symlinked, full suite (`npx jest`, 76 suites) per mutant, `git checkout -- src` after each.

| # | File:line | Mutation | Result |
| - | --------- | -------- | ------ |
| Md2 | `domain/payload.ts:20` | keep blank pyramid positions unless all are blank (`"40--45kg"`) | KILLED (1 test, `payload.test.ts:24`) |
| Mg | `use-rest-timer.ts:33` | `>` back to `>=` (2000 ms stops vibrating) | KILLED (1 test, the 2000 ms case) |
| Mh | `use-rest-timer.ts:33` | `> ON_TIME_MS` -> `> ON_TIME_MS + 1` (2001 ms still vibrates) | KILLED (1 test, the 2001 ms case) |
| Mi | `domain/payload.ts:23` | non-pyramid joins all filled loads instead of `filled[0]` | SURVIVED, judged equivalent: `loadEntryCount` (`domain/loads.ts:28-30`) gives exactly one load entry for a non-pyramid exercise and `buildPayload` has a single caller (`draft-store.ts:249`), so `filled` has at most one element on every reachable path; the outputs differ only for an input the app never builds |
| M13 | `queries.ts:56` | cache fallback on `>= 400` | KILLED (8 tests) |
| M37 | `draft-store.ts:260` | `dirty: item.dirty` in the concluded row | KILLED (1 test) |
| M57 | `draft-store.ts:126` | `??=` -> `=` on reopen | KILLED (1 test) |
| Mc | `drafts-repo.ts:91` | purge ignores the 7-day cutoff | KILLED (2 tests) |

**Sensor depth**: P0 manual fault injection, 8 mutants (4 targeted, 3 earlier-round regressions at random plus Mc, 1 new boundary-equivalent), 7 killed, 1 survived (Mi, equivalent on the reachable domain). Both iteration-1 survivors (Md2, Mg) are now killed, and no regression among the re-run earlier mutants.
**Result**: PASS (no surviving non-equivalent mutant).

### C. Gates (real tree at 6c28da4)

typecheck exit 0; lint exit 0; `npm test` 76 suites, 1139/1139 passed (1136 + 3 new tests); `npx expo-doctor` 20/20.

### D. Spec-anchored check and gaps

TRAIN-13 and TRAIN-50 now PASS with exact assertions: 65/65 requirements pinned. G10 and G11 closed (d792559, 6c28da4).

Remaining gaps, judged non-blocking against the spec:
- G12 (no test that the failure after a reconnect kick uses the next delay, 15 s): TRAIN-28 requires the counter to be kept, which is pinned (`outbox-repo.test.ts`, Me killed); the delay is a pure function of `attempts`, covered by the growing-wait tests in `outbox-engine.test.ts`. Combination untested, no spec outcome unpinned.
- G13 (past-date workout): the spec edge case says it "registers the same way"; with no guard it does. Nothing to assert beyond absence of a block.
- `outbox/index.ts:54-58`: no `mine !== token` re-check between `outbox.start` and `purgeConfirmedDraftsOlderThan`. Worst case, a stale session deletes confirmed drafts older than 7 days of its own user (the SQL is keyed by `userId`, never touches unconfirmed or queued rows); no data loss and no cross-user effect.
- Mi: `buildPayload` itself would join several loads for a non-pyramid input; unreachable today (see B).
- Manual device checks (list below) remain pending; they need hardware and a real backend.

**Overall**: PASS. **Next steps**: run the manual device checks; no further verification iteration is required.

**validate_state.py**: `python3 <skill-dir>/scripts/validate_state.py training-execution` -> "0 error(s) across [training-execution]", exit 0.

---

## Re-verification 1 of 3: training-execution - PASS-WITH-GAPS (65/65 behaviors implemented; 2 non-equivalent surviving mutants on spec-amended values)

**Date**: 2026-12-05 (first verification 2026-12-04, FAIL at 88bb389)
**Spec**: `.specs/features/training-execution/spec.md` (TRAIN-01..TRAIN-65)
**Diff range**: feature `6e334ea..HEAD` (HEAD = f0f8a8a); since the first report `88bb389..HEAD` (commits 2794c09, 178a33b, a3c4624, 64781bb, 9b67835, a4a8f36, 2ad5878, f0f8a8a: 3 files under `src/`, 7 test files, `spec.md`)
**Verifier**: independent sub-agent (author != verifier); real tree never mutated, sensor ran in a scratch `git worktree`.

Verdict in one line: the five fixes land: TRAIN-23 now has a production caller and a test through the real session wiring, and the four old survivors (M13, M37, M41, M57) plus the slow M05 are killed. Of the four spec amendments, TRAIN-41 (singular) and TRAIN-28 (counter kept, repo level) are pinned exactly, but TRAIN-13 (amended partial-pyramid examples) and the TRAIN-50 2 s boundary are not: mutants Md2 and Mg survive. 63 requirements fully evidenced, 2 partial (TRAIN-13, TRAIN-50), production behavior correct for all 65. Gates green. Not PASS: PASS requires no surviving non-equivalent mutant.

**Line-number note**: rows not touched by the fixes keep citations from 88bb389. In files edited since, later lines shifted: `draft-store.test.ts` after line 276 by +12/+13; `outbox-engine.test.ts` after 627 by +18; `outbox-session.test.ts` after 170 by +42; `use-day-exercises.test.tsx` after 137 by +24; `use-cycle-trainings.test.tsx` after 155 by +12; `treinos-detail.test.tsx` after 113 by +9; `user-data.test.ts` lost its `eraseResponseCache` cases (lines 59-66, 90-94). Every row that changed behavior or evidence was re-cited against the current files.

---

## Task Completion

tasks.md has 58 tasks (T1-T58), every one `**Status**: Done` (58 matches of `**Status**: Done`; no unchecked task box). STATE.md Handoff says Execute complete, validation pending. Working tree was clean at start (`git status --porcelain` empty), no stash, one branch (`main`).

---

## Gate Check

- **Gate command** (Build gate, tasks.md): `npm run typecheck && npm run lint && npm test && npx expo-doctor`
- **typecheck**: exit 0. **lint** (`expo lint`): exit 0, no output beyond env lines. **expo-doctor**: 20/20 checks passed. (Re-run 2026-12-05 in the real tree at f0f8a8a.)
- **npm test**: 76 suites passed / 76; **1136 tests passed / 1136** in about 10 s, 0 failed, 0 skipped (first report: 1125; +14 new tests, -3 removed `eraseResponseCache` tests, because that dead export was deleted in 2ad5878) (no `.skip`/`.only`/`xit`/`todo` in `tests/`; the two grep hits in `tests/training/use-rest-timer.test.tsx:164,197` are the hook's `skip()` action).
- **Test count before feature**: 494 (mobile-auth floor, spec/tasks.md). After: 1136. Delta +642. No test deleted or weakened in the diff range (`git diff 6e334ea..HEAD -- tests` adds files and extends `jest.config.js`/setup only).
- **Global NetInfo mock** (`jest.config.js` `setupFiles` + `tests/setup-netinfo.js`): it only stubs the native module with the library's own `netinfo-mock.js`. It never fires events or answers readings, so tests that need connectivity drive the handler themselves (`tests/training/connectivity.test.tsx:21-26` `emitNet`, `:94-143` kick expectations; `tests/integration/training-journeys.test.tsx:147-176` via `setConnection`). It does not hide real behavior. Minor redundancy: three test files repeat the same `jest.mock` the setup file already applies.

---

## Spec-Anchored Acceptance Criteria

Paths are under `tests/` (production under `src/`). "Prod" = production `file:line`. Last column: PASS = asserted value equals the spec-defined outcome; GAP = no behavior or no assertion; SPEC-GAP = spec does not define the outcome precisely (noted, test passes what the implementation chose).

| ID | Spec-defined outcome | Test `file:line` + assertion | Prod | Result |
| -- | -------------------- | ---------------------------- | ---- | ------ |
| TRAIN-01 | GET `/diary/exercises/{date}`, show `training_type`, exercises ordered by `order` | `training/use-day-exercises.test.tsx:93-105` `getDay toHaveBeenCalledWith('2026-12-04')`, `data toEqual({status:'ok',data:day,source:'network',...})`; `training/use-workout.test.tsx:122-133` `exercises.map(id) toEqual([1,2,3])`, `training toEqual({scheduleId:10,type:'Treino A',...})` (mutant M40 sort removed: killed) | `features/training/queries.ts:100-109`, `use-workout.ts:51-54`, `app/training/[date].tsx:109-113`, `services/endpoints/diary.ts:32-35` | PASS |
| TRAIN-02 | invalid date: "Data inválida.", no API call | `training/use-day-exercises.test.tsx:74-83` `getDay not.toHaveBeenCalled()` for 6 invalid dates; `routes/training-route.test.tsx:180-185` `findByText('Data inválida.')`, `getDay not.toHaveBeenCalled()` | `queries.ts:41-47,101`, `use-workout.ts:14,57` | PASS |
| TRAIN-03 | 404: "Nenhum treino agendado para este dia.", no execute button | `training/use-day-exercises.test.tsx:173-182`; `routes/training-route.test.tsx:187-193` `findByText('Nenhum treino agendado para este dia.')`; `:164` no retry button | `queries.ts:106`, `use-workout.ts:15,58`, `app/training/[date].tsx:76-87` (only "Voltar") | PASS |
| TRAIN-04 | name, category, details, suggested load exactly as `weight`, last session with date | `training/exercise-card.test.tsx:76-84` `getByText('Sugerido: 40kg')`, `'Última sessão: 37.5kg em 27/11/2026'`; `:86-91` pyramid `'Sugerido: 10-20-30kg'` (M15 recompute: killed) | `components/exercise-card.tsx:58-63` | PASS |
| TRAIN-05 | pyramid (>=2 values) one entry per value, else one | `training/loads.test.ts:5-33,54-58`; `training/exercise-card.test.tsx:116-131` `getByLabelText('Carga da série 3 (kg)')`, `getAllByRole('checkbox') toHaveLength(3)` (M23 threshold: killed) | `domain/loads.ts:13-28` | PASS |
| TRAIN-06 | prefill: strip kg, split `-`; equal count -> one each, one value -> repeat, else empty | `training/loads.test.ts:36-52` (incl. repeat case, M53 killed); `training/draft-store.test.ts:89-96` | `domain/loads.ts:31-44`, `draft-store.ts:74-83` | PASS |
| TRAIN-07 | +/- 2.5, clamp 0..999 | `training/loads.test.ts:78-96`; `training/load-entry.test.tsx:12-49`; `training/draft-store.test.ts:145` (M31, M46 killed) | `domain/loads.ts:60-65` | PASS |
| TRAIN-08 | invalid load: "Informe uma carga válida (0 a 999 kg).", cannot conclude | `training/loads.test.ts:61-75` (`rejects '-1','1000','42.55','abc','1e3'`); `training/load-entry.test.tsx:74-85`; `training/exercise-card.test.tsx:201-218` text at `:207`, button disabled; `training/draft-store.test.ts:302` nothing written | `domain/loads.ts:48-57`, `load-entry.tsx:22,9`, `exercise-card.tsx:37,105`, `draft-store.ts:245-247` | PASS |
| TRAIN-09 | toggle the set, short vibration | `training/set-check.test.tsx:10-30`; `training/draft-store.test.ts:241-262` (one light impact); `training/exercise-card.test.tsx:146` | `components/set-check.tsx`, `draft-store.ts:201-212` | PASS |
| TRAIN-10 | progress bar, "N de M exercícios" | `training/progress-bar.test.tsx:10-14` `'2 de 5 exercícios'`; `training/use-workout.test.tsx:134-150` `progress toEqual({done:1,total:3,text:'1 de 3 exercícios'})` | `components/progress-bar.tsx:8`, `use-workout.ts:46-48,74` | PASS |
| TRAIN-11 | swipe or Anterior/Próximo, loads kept | `routes/training-route.test.tsx:248-279` (`'Exercício 2 de 3'`, swipe, typed `'55'` survives) | `app/training/[date].tsx:118-148` | PASS |
| TRAIN-12 | Concluir: draft, queue, advance | `routes/training-route.test.tsx:281-291` `getOutboxItem toMatchObject({status:'pending'})`, `'Exercício 2 de 3'`; `training/draft-store.test.ts:316-342`; `training/exercise-card.test.tsx:220` | `draft-store.ts:237-283`, `exercise-card.tsx:45-48` | PASS |
| TRAIN-13 | `actual_weight` `"40-42.5-45kg"` / `"40"` / `""`; pyramid with blank sets omits them: `["40","","45"]` -> `"40-45kg"`, `["40","",""]` -> `"40kg"`; `sets_completed`=ticked, `reps_completed`=`planned_reps` | `training/payload.test.ts:7-39` (exact strings, whole-body `toEqual` at `:34`); `:20-22` all-empty pyramid -> `""`; `training/draft-store.test.ts:326-345` exact JSON (M20, M44, M45, M52, Md killed). **The two amended examples are NOT asserted anywhere** (`grep "40-45kg"` in `tests/` is empty): mutant Md2 (keep blank positions unless all blank) SURVIVES | `domain/payload.ts:19-24` (`filter(Boolean)`; behavior matches the amended text) | PARTIAL: production correct, amended examples unpinned (G10) |
| TRAIN-14 | all exercises confirmed -> "Treino concluído" | `routes/training-route.test.tsx:333-349` `findByText('Treino concluído')`, absent while one is unsaved; `training/use-workout.test.tsx:152`; `training/draft-store.test.ts:471` | `app/training/[date].tsx:89-100`, `draft-store.ts:226-229` | PASS |
| TRAIN-15 | edit of a concluded exercise leaves "saved", needs Concluir again | `local-store/drafts-repo.test.ts:85-90` `toMatchObject({saved_version:2,dirty:1})`; `:97-102` re-conclusion `dirty:0`; `training/draft-store.test.ts:383-404` (`statusOf toBe('not_done')`, DB `dirty` 1 at `:394`, re-conclusion `expect((await getDrafts(mockDb,'7',10))[0].dirty).toBe(0)` at `:399` (new, F3), then `'pending'`); `:407-419` edit between conclusion and 2xx stays unsent (`dirty:true`, DB dirty 1) (M01, M24, M38 killed; **M37 now killed**: 1 test) | `draft-store.ts:168,260`, `drafts-repo.ts:62-75`, `exercise-status.ts:15` | PASS |
| TRAIN-16 | write SQLite before changing memory/indicators | `training/draft-store.test.ts:98-143` (write observed before the memory flips) | `draft-store.ts:161-181,253-264` | PASS |
| TRAIN-17 | reopen restores loads, checks, concluded over server data | `training/draft-store.test.ts:157-181`; `training/use-workout.test.tsx:163-172` | `draft-store.ts:85-134` | PASS |
| TRAIN-18 | drafts keyed by `user.id`, only the current user's shown and sent | `local-store/drafts-repo.test.ts:69,116`; `training/draft-store.test.ts:202`; `local-store/outbox-repo.test.ts:107,144,191,358`; `training/outbox-engine.test.ts:616-645` (`weights() toEqual(['1:40'])`); new `:630-645` foreign row returned by the lookup ends the pass (`lookups toBeLessThan(5)`, `weights() toEqual([])`, row still `pending`); `training/use-day-exercises.test.tsx:151`; `training/use-cycle-trainings.test.tsx:158` (M05, M14 killed; **M05 now fails in 4 tests in seconds, no hang**) | every repo function takes `userId`; `engine.ts:163` `if (due.user_id !== user) return` | PASS |
| TRAIN-19 | write fails: keep memory, "Não foi possível guardar no aparelho. Não feche o app.", not pending | `training/draft-store.test.ts:266-277` (`saveError` toBe `SAVE_ERROR`, queue empty; `:272` text pinned), `:279-289` new (F5): after a rejected write `getDrafts` is `[]`, reopening the same workout keeps `loads[0]` `'55'` and `saveError`; `:356-366` rollback; `training/exercise-card.test.tsx:243-246` exact text (**M57 now killed**) | `draft-store.ts:15,126,172-180,266`, `exercise-card.tsx:89-93` | PASS |
| TRAIN-20 | on open with session and connection, GET today in background, store, ignore 404 | `training/use-training-sync.test.tsx:52-59,68-92,123-133`; `training/use-cycle-trainings.test.tsx` prefetch cases | `queries.ts:159-166`, `use-training-sync.ts:21-31`, `app/(tabs)/_layout.tsx:9` | PASS |
| TRAIN-21 | offline with stored response: show it with "Dados de <data e hora>"; only network/timeout/5xx may serve the copy | `routes/training-route.test.tsx:206-212` `getByText('Dados de 03/12/2026 09:05')`, `:214-218` absent for network data; `training/use-day-exercises.test.tsx:107-139` (also 5xx); new negatives `:140-162`: 400/403/422 with a stored copy -> `isError`, `data` undefined, `getDay` called once; 404 -> `{status:'none'}` (F2; **M13 now killed**, 8 tests) | `queries.ts:55-57,69-93`, `app/training/[date].tsx:106-108` | PASS |
| TRAIN-22 | offline, nothing stored: "Sem conexão e este treino ainda não foi baixado." | `training/use-workout.test.tsx:230-237` `message toBe(...)`; `routes/training-route.test.tsx:144`; `training/use-day-exercises.test.tsx:140-150` | `use-workout.ts:17,61` | PASS |
| TRAIN-23 | on app open delete confirmed drafts older than 7 days, keep pending/attention | Repo: `local-store/drafts-repo.test.ts:124-160` (7-day cutoff, unconfirmed/pending/attention/other-user kept). **Through the real wiring** (`startOutboxSession` + `mockManager.signIn`): `training/outbox-session.test.ts:174-205` `expect(await exercises('2')).toEqual([2, 3, 4, 5])` (old confirmed purged; never-concluded, newer-conclusion, recent-confirmed and queued kept; other-user row gone by TRAIN-36), `:207-213` purge rejecting never blocks the send (`sentExercises toEqual([7])`) (Ma, Mb, Mc killed) | `outbox/index.ts:54-58` calls `purgeConfirmedDraftsOlderThan(db, user, localIsoDate(today()))` once per session start, after `outbox.start`; SQL `drafts-repo.ts:82-100` | PASS (F1 fixed) |
| TRAIN-24 | enqueue key `user:schedule:exercise`, payload of TRAIN-13, keep newest per key | `local-store/outbox-repo.test.ts:45-77` (single row, newest payload, version+1; M07 killed); `training/draft-store.test.ts:357-368` | `outbox-repo.ts:20-37`, `draft-store.ts:253-264` | PASS |
| TRAIN-25 | one at a time, enqueue order | `training/outbox-engine.test.ts:141-235` (`maxInFlight`, order); `integration/training-journeys.test.tsx:147-176` `keysOf() toEqual(['10:1','10:2'])` (M27 killed) | `outbox/engine.ts:154-177`, `outbox-repo.ts:61-69` | PASS |
| TRAIN-26 | "Salvo no servidor" only after 2xx | `training/outbox-engine.test.ts:235-247` (in flight: `saved_version:0`; after: `saved_version:1`), `:249-258`, `:449`; `training/status-badge.test.tsx:30`; `integration/training-journeys.test.tsx:147-196`; success criterion: `:184-196` (M03, M04 killed) | `engine.ts:142-151`, `exercise-status.ts:13-16`, `status-badge.tsx:6-12` | PASS |
| TRAIN-27 | five states with exact labels | `training/status-badge.test.tsx:5-42` (`Não concluído`, `Pendente de envio`, `Enviando…`, `Salvo no servidor`, `Precisa de atenção`); `training/exercise-status.test.ts:1-37` | `status-badge.tsx:6-12`, `exercise-status.ts` | PASS |
| TRAIN-28 | retry network/timeout/408/429/5xx at 5 s, 15 s, 45 s, 2 min, then 5 min; on reconnect and foreground send the waiting items at once without zeroing the attempt counter | `training/backoff.test.ts:4-12`; `training/classify.test.ts:8-22`; `training/outbox-engine.test.ts:340-383` (`next_attempt_at: start+5_000`, `+15_000`, `+45_000`, boundary), `:401-410` 429 `60_000`; `:904-912` kick `{resetWait:true}` retries waiting items now (`sent toHaveLength(2)`); `:914-922` attention not woken; **counter kept**: `local-store/outbox-repo.test.ts:320-340` `toMatchObject({status:'pending',attempts:3,next_attempt_at:5000})`; `training/connectivity.test.tsx:94-145` `kick toHaveBeenCalledWith({resetWait:true})` (M17, M22, M36, M48, Me killed) | `backoff.ts`, `classify.ts:20-24`, `engine.ts:122-123,247-261`, `outbox-repo.ts:170-175`, `connectivity.ts:34-47` | PASS (amended text pinned at repo level) |
| TRAIN-29 | 400/404/422/other 4xx (not 401/408/429): attention, no auto retry, text "Este exercício não pôde ser salvo. Toque para tentar de novo." | `training/classify.test.ts:24-31`; `training/outbox-engine.test.ts:465-500` (`status:'attention', last_status:status`, `sent` length stays 1 after 24 h); `training/exercise-card.test.tsx:266-275` exact text (M08, M09, M54 killed) | `classify.ts:23`, `engine.ts:119-120`, `exercise-card.tsx:95-103` | PASS |
| TRAIN-30 | Tentar de novo: back to pending and send | `training/draft-store.test.ts:409-440`; `local-store/outbox-repo.test.ts:177-190` (`attempts 0`, due now) | `draft-store.ts:318-338`, `outbox-repo.ts:112-118` | PASS |
| TRAIN-31 | Descartar: delete item and draft, show "Não concluído" | `training/draft-store.test.ts:441-468` (M58 killed); `training/exercise-card.test.tsx:277-285` | `draft-store.ts:341-364` | PASS |
| TRAIN-32 | 401 token: refresh acts; if session ends keep item pending, no attempt counted | `training/classify.test.ts:32`; `training/outbox-engine.test.ts:503-565` `toMatchObject({status:'pending',attempts:2,next_attempt_at:1234,sent_version:null})`, loop stops (M10 killed) | `classify.ts:17`, `engine.ts:117-118,172-174` | PASS |
| TRAIN-33 | re-conclusion during a send queued after it, never two requests of one key | `training/outbox-engine.test.ts:273-338` (`maxInFlight 1`, `weights() toEqual(['1:40','1:45'])`, `saved_version:1,concluded_version:2`); `local-store/outbox-repo.test.ts:87-99,200-232`; `integration/training-journeys.test.tsx:198-226` (M21, M26, M35 killed) | `outbox-repo.ts:20-37,125-143`, `engine.ts:114-116,194-212` | PASS |
| TRAIN-34 | on open resume pending, `sending` treated as pending | `training/outbox-engine.test.ts:574-614`; `local-store/outbox-repo.test.ts:247-269`; `routes/tabs-layout.test.tsx:73-82`; `integration/training-journeys.test.tsx:198-246` | `engine.ts:229-244`, `outbox-repo.ts:152-158`, `use-training-sync.ts`, `app/(tabs)/_layout.tsx:9` | PASS |
| TRAIN-35 | offline notice "Sem conexão. Seus registros ficam no aparelho e são enviados quando a conexão voltar." | `training/offline-banner.test.tsx:11-27` `MESSAGE` exact; `training/connectivity.test.tsx:78-92`; `routes/training-route.test.tsx:221`; journeys `:147-153` (M49 killed) | `offline-banner.tsx:7-26`, `connectivity.ts:11-27` | PASS |
| TRAIN-36 | different user signs in: erase other user's drafts, queue, cache | `training/outbox-session.test.ts:96-155` (still green after F1; the new TRAIN-23 test also relies on it at `:196-203`); `local-store/user-data.test.ts:50-58`; `integration/training-journeys.test.tsx:306-336` (`rowCount('outbox','7') toBe(0)`, `posts() toHaveLength(0)`); (M06 killed) | `outbox/index.ts:39-45`, `user-data.ts:13-17` | PASS |
| TRAIN-37 | session ends by expiry/trainer: keep data, send nothing until same user signs in | `training/outbox-session.test.ts:173-225`; `training/outbox-engine.test.ts:647-715`; `routes/tabs-layout.test.tsx:84-100` (rows `total toBe(1)`) (M28 killed) | `outbox/index.ts:37-38`, `engine.ts:214-221` | PASS |
| TRAIN-38 | no payload or tokens in logs, routes, params, error messages | `integration/training-hygiene.test.ts:148-163` (console capture over the whole flow, self-check at `:149`), `:165-189` (500, 422 echoing the load, network, timeout), `:191-206` (route is `/training/<date>`, `queryKeys toEqual([['exercises', DATE]])`), `:208-229` (SQLite holds no token/password) | no `console.*` in `src/` (grep clean) | PASS |
| TRAIN-39 | dialog with count and "Tentar enviar agora" / "Sair e descartar" / "Cancelar", session kept | `training/use-sign-out.test.tsx:70-83` `title toBe('3 registros não enviados')`, `labels toEqual(['Cancelar','Tentar enviar agora','Sair e descartar'])`, `mockEnd not.toHaveBeenCalled()`; `auth/home-placeholder.test.tsx:156`; `training/sign-out.test.ts:58-69` (M11 killed) | `use-sign-out.ts:37-91`, `sign-out.ts:8-10` | PASS |
| TRAIN-40 | send now; all confirmed -> end session; else dialog again with remaining count | `training/use-sign-out.test.tsx:96-150` (`mockFlush toHaveBeenCalledWith(20000)`, `mockEnd toHaveBeenCalledWith('user')`; remaining case `title toBe('1 registro não enviado')`, stored count trusted over the flush number); `integration/training-journeys.test.tsx:270-285`; `training/outbox-engine.test.ts:756-870` (M43 killed) | `use-sign-out.ts:65-84`, `engine.ts:262-277` | PASS |
| TRAIN-41 | offline: only "Sair e descartar" and "Cancelar", text "Os N registros não enviados serão perdidos." (N=1: "O 1 registro não enviado será perdido.") | `training/use-sign-out.test.tsx:152-165` `labels toEqual(['Cancelar','Sair e descartar'])`, `message toBe('Os 3 registros não enviados serão perdidos.')`, `mockFlush not.toHaveBeenCalled()`; `:167-175` `message toBe('O 1 registro não enviado será perdido.')` (exact amended text) (M12 killed) | `use-sign-out.ts:11-17,61-64` | PASS |
| TRAIN-42 | Sair e descartar: erase drafts, queue, cache, then end session | `training/use-sign-out.test.tsx:178-188` `countRows('outbox') toBe(0)`, `mockEnd toHaveBeenCalledWith('user')`; `training/sign-out.test.ts:71-98` (erase failure never blocks the sign-out); `local-store/user-data.test.ts:36-48`; journeys `:287-303` (M25, M29 killed) | `sign-out.ts:16-24`, `user-data.ts:6-10` | PASS |
| TRAIN-43 | nothing unsent: erase drafts and cache, end session without the unsent dialog | `training/use-sign-out.test.tsx:201-235` (keeps `'Sair da conta?'`, Sair erases drafts `countRows('drafts') toBe(0)`); `training/sign-out.test.ts:100-110`; `auth/home-placeholder.test.tsx:175` | `use-sign-out.ts:55-58`, `sign-out.ts` (uses `eraseUser`; the dead `eraseResponseCache` was removed in 2ad5878) | PASS |
| TRAIN-44 | `<n>seg` in `details` gives the rest; else no timer | `training/rest.test.ts:3-22` (`'45seg de Descanso'` -> 45, null cases); `training/exercise-card.test.tsx:191` | `domain/rest.ts:1-10` | PASS |
| TRAIN-45 | marking a non-last set starts the countdown with seconds shown | `training/exercise-card.test.tsx:163-198` (not last starts, last/untick/no-rest do not); `training/rest-timer.test.tsx:13-33`; `training/use-rest-timer.test.tsx:56-93` (M50 killed) | `exercise-card.tsx:39-43`, `use-rest-timer.ts:23-25` | PASS |
| TRAIN-46 | seconds derived from the end instant, not ticks | `training/use-rest-timer.test.tsx:73-83` (clock jump shows on next read); `hooks/use-countdown.test.tsx` `rounds up: 90.5 s left reads 91` (M16 killed) | `use-rest-timer.ts:17-20`, `hooks/use-countdown.ts:11-36` | PASS |
| TRAIN-47 | at 0 vibrate once, "Descanso concluído" | `training/use-rest-timer.test.tsx:95-128` (vibrates exactly once); `training/rest-timer.test.tsx:47-59` | `use-rest-timer.ts:28-39`, `rest-timer.tsx:26` | PASS |
| TRAIN-48 | Pular descanso ends without vibrating | `training/use-rest-timer.test.tsx:158-171`; `training/rest-timer.test.tsx:36-44` | `use-rest-timer.ts:26`, `rest-timer.tsx:29` | PASS |
| TRAIN-49 | screen awake while focused and counting; released on leave/end | `training/use-rest-timer.test.tsx:173-245` (tag `'rest'`, release on end/skip/blur/unmount) (M51 killed) | `use-rest-timer.ts:41-49` | PASS |
| TRAIN-50 | back to foreground: recompute from end instant; already passed -> "Descanso concluído" without vibrating; TRAIN-47 vibration only if the end is noticed within 2 s of the planned instant | `training/use-rest-timer.test.tsx:131-142` (10 s late: `notify not.toHaveBeenCalled()`, `finished:true`), `:144-153` (1.5 s late: `notify toHaveBeenCalledTimes(1)`) (M34, Mf 2 s->60 s killed). Exactly 2000 ms is not pinned: mutant Mg (`>=` -> `>`) SURVIVES | `use-rest-timer.ts:9,33` (`>= ON_TIME_MS` returns, so exactly 2 s does not vibrate; spec says "até 2 s") | PARTIAL: 2 s value pinned within a 0.5-10 s window, boundary unpinned (G11) |
| TRAIN-51 | timer not stored nor sent | `training/use-rest-timer.test.tsx:246-260` (no database call; source imports no repo/queue/endpoint) | `use-rest-timer.ts` (state is only `endsAt`) | PASS |
| TRAIN-52 | Treinos tab: GET cycle-trainings, list active cycles with trainings | `training/cycle-list.test.tsx:66-90`; `routes/treinos-index.test.tsx:102-118`; `routes/tabs-layout.test.tsx:57-63` (`['Início','Treinos']`); `api/diary-endpoints.test.ts` schema | `queries.ts:127-137`, `cycle-list.tsx:17-97`, `app/(tabs)/_layout.tsx:23-26` | PASS |
| TRAIN-53 | detail: name, level, frequency, exercise count, times scheduled, cycle period, from `cycle-trainings`; no other endpoint | `training/training-detail.test.tsx:51-61` `getByText('Agendado 2 vezes')`, `'8 exercícios'`, `'Ciclo Ciclo Força: 01/12/2026 a 31/12/2026'`; `routes/treinos-detail.test.tsx:105-126`; new `:116-123` `getCycles toHaveBeenCalled`, `getDay not.toHaveBeenCalled`, `getAvailable not.toHaveBeenCalled` (F4; **M41 now killed**) | `training-detail.tsx:41-55`, `app/(tabs)/treinos/[cycleId]/[templateId].tsx:23-27` | PASS |
| TRAIN-54 | no active cycle: "Nenhum ciclo ativo. Fale com seu treinador." | `training/cycle-list.test.tsx:101-107` `getByText(...)`; `api/diary-endpoints.test.ts:254` empty list valid | `cycle-list.tsx:61` | PASS |
| TRAIN-55 | load fails with stored list: list with "Atualizado há <tempo>" and "Tentar de novo"; 4xx never serves the list | `training/cycle-list.test.tsx:111-128` `getByText('Atualizado há 5 min')`, refetch called; `training/use-cycle-trainings.test.tsx` (network and 5xx fall back; M42 killed); new `:158-168` `it.each([400,403,404,422])`: `isError` true, `data` undefined, `error.status` equals status, `getCycles` once (**M13 now killed**) | `queries.ts:55-57,69-93`, `cycle-list.tsx:54-59`, `domain/dates.ts:21-29` | PASS |
| TRAIN-56 | load fails, nothing stored: "Não foi possível carregar os treinos." + "Tentar de novo" | `training/cycle-list.test.tsx:131-140` | `cycle-list.tsx:41-48` | PASS |
| TRAIN-57 | today scheduled: "Executar" opens `training/<hoje>` | `training/cycle-list.test.tsx:143-185` (template and cycle must both match; reports today); `routes/treinos-index.test.tsx:129-145` | `cycle-list.tsx:69-89` | PASS |
| TRAIN-58 | confirm: POST schedule `{training_date, template_id, cycle_id}` | `training/training-detail.test.tsx:79-97`; `training/use-schedule.test.tsx:157-180`; `api/diary-endpoints.test.ts` body shape; `training/day-picker.test.tsx:20-110` (14 days max, cycle bounds, no UTC off-by-one; M19 killed); `training/dates.test.ts:3-8` | `use-schedule.ts:50-65`, `diary.ts:133-139`, `day-picker.tsx:18-34` | PASS |
| TRAIN-59 | offline: "Agendar precisa de internet.", nothing queued | `training/training-detail.test.tsx:107-113` `schedule not.toHaveBeenCalled()`; `training/use-schedule.test.tsx:94-112` (M18 killed) | `use-schedule.ts:10,53` | PASS |
| TRAIN-60 | 409: "Este dia já tem exercícios registrados de outro treino.", nothing local changes | `training/training-detail.test.tsx:115-121`; `training/use-schedule.test.tsx:115-132` (M55 killed) | `use-schedule.ts:11,25` | PASS |
| TRAIN-61 | 400: "Este treino não está disponível nesta data." | `training/training-detail.test.tsx:123-129`; `training/use-schedule.test.tsx:134-143` | `use-schedule.ts:12,26` | PASS |
| TRAIN-62 | 2xx: refresh lists, offer "Executar agora" opening `training/<data>` | `training/training-detail.test.tsx:142-160`; `routes/treinos-detail.test.tsx:128-` (scheduling today then tapping opens `training/<date>`); `training/use-schedule.test.tsx:157-180` | `use-schedule.ts:39-47`, `training-detail.tsx:68-75` | PASS |
| TRAIN-63 | one request at a time, button disabled | `training/training-detail.test.tsx:163-180`; `training/use-schedule.test.tsx:181-218` (M56 killed) | `use-schedule.ts:38,52` | PASS |
| TRAIN-64 | one "Ver vídeo" per https URL, opens in browser | `training/video-links.test.tsx:15-39` (`openBrowserAsync` called with that URL) | `video-links.tsx:17-30` | PASS |
| TRAIN-65 | non-https ignored | `training/video-links.test.tsx:41-62` (M30 killed) | `video-links.tsx:7,20` | PASS |

**Status**: 63 PASS (incl. TRAIN-23, now wired and tested), 2 PARTIAL (TRAIN-13, TRAIN-50: behavior correct, amended value or boundary not asserted). No spec-precision gap remains open: the four items were decided in f0f8a8a; two of the four need a test (G10, G11).

### Items examined explicitly in the re-verification

1. **TRAIN-23 (F1)**: `outbox/index.ts:54-58` calls the purge once per authenticated session start (after `outbox.start`, failure-tolerant); `today` is injectable (`index.ts:25`) and defaults to `new Date()`. `outbox.start` does not await the send loop (`engine.ts` `start` calls `run()` without awaiting `loop`), so the purge is not held behind network sends. Minor: `index.ts:54` does not re-check `mine !== token` after `start`, so a user switch during the start may still purge the previous user's old confirmed drafts; harmless (same retention rule, those drafts are about to be erased by TRAIN-36 anyway).
2. **F2 (M13)**: `queries.ts:55-57` falls back only for `network` and `http >= 500`; the new negatives (400/403/422 on the day, 400/403/404/422 on the list, 404 on the day -> `none`) kill the mutant.
3. **F3 (M37)**, **F4 (M41)**, **F5 (M57)**: each has an exact assertion (see TRAIN-15, TRAIN-53, TRAIN-19 rows); all three mutants are killed.
4. **F7**: `engine.ts:163` returns from the pass when the due row belongs to another user; M05 (`nextDue` ignores `user_id`) now fails 4 tests in seconds (`outbox-repo.test.ts` "never returns the item of another user", `outbox-engine.test.ts` "never reads, resets or sends the rows of another user", `outbox-session.test.ts` "failed purge does not stop the new user..."). The spin test is bounded (`outbox-engine.test.ts:630-645`, 50 lookups) so a regression fails instead of hanging.
5. **Spec amendment f0f8a8a** (four user decisions): TRAIN-41 singular pinned (`use-sign-out.test.tsx:167-175`); TRAIN-28 counter kept pinned at repo level (`outbox-repo.test.ts:337`, `attempts: 3`), and the immediate retry at engine level (`outbox-engine.test.ts:904-912`); TRAIN-50 2 s pinned only between 1.5 s and 10 s (Mf killed, Mg survives); TRAIN-13 amended examples `["40","","45"]` -> `"40-45kg"` and `["40","",""]` -> `"40kg"` are not asserted by any test (Md2 survives). `domain/payload.ts:19-24` implements the amended text.
6. **Dead code**: `eraseResponseCache` and its three tests are gone (2ad5878); no remaining reference in `src/` or `tests/`.
7. **Global NetInfo mock**: unchanged, does not hide behavior (see Gate Check).

---

## Edge Cases and Success Criteria

- [x] `exercises` empty: "Este treino não tem exercícios." (`training/use-workout.test.tsx:259-267`; prod `use-workout.ts:16,63`).
- [x] Response outside the schema: "Não foi possível carregar o treino.", no partial data (`use-workout.test.tsx:240-249`; `use-day-exercises.test.tsx:161-171`).
- [x] Server weights differ from the draft: draft wins (`use-workout.test.tsx:163-172`; memory-wins on reopen after a failed write: `draft-store.test.ts:279-289`, M57 killed).
- [x] Same exercise concluded twice: one queue item (`training/draft-store.test.ts:357-368`; `local-store/outbox-repo.test.ts:72-78`).
- [x] `planned_sets` 0 or null, not a pyramid: 1 set (`training/loads.test.ts:28-33`).
- [x] App closed while "Enviando…": resent at next open (`integration/training-journeys.test.tsx:199-226`; `training/outbox-engine.test.ts:574`).
- [ ] Past-date workout "registers the same way": no test and no code that blocks it; nothing to verify beyond absence of a guard.
- Success criteria: fake-clock queue test (coalescing, growing wait, 4xx no retry, restart) present (`training/outbox-engine.test.ts`); no "Salvo no servidor" before 2xx (`status-badge.test.tsx:30`, `training-journeys.test.tsx:184-196`); other user's draft/queue/cache never shown or sent (`training-journeys.test.tsx:306-336`, `outbox-session.test.ts:96`); sign-out count and discard (`use-sign-out.test.tsx:70-200`). The first criterion (Expo Go, airplane mode, real backend) needs a device (pending, below).

---

## Discrimination Sensor

**Re-run (2026-12-05)**: temporary `git worktree` at f0f8a8a under the scratchpad, `node_modules` symlinked, full suite (`npx jest`, 76 suites, about 10 s) per mutant, file restored with `git checkout` after each run; worktree removed and `git worktree prune` run; real-tree `git status --porcelain` empty before and after. The 57 valid mutants of the first run (M01-M58 except M33) are carried: M01-M58 other than the rows below were not re-run (their code did not change in 88bb389..HEAD, except `engine.ts` +1 line and `outbox/index.ts`, `user-data.ts`; the first run killed them, the full suite is green, and the changed lines are covered by the new mutants below).

| # | File:line | Mutation | Result |
| - | --------- | -------- | ------ |
| M13 | `queries.ts:56` | cache fallback also on 4xx (`>= 400`) | KILLED (8 tests: use-day-exercises 4, use-cycle-trainings 4) |
| M37 | `draft-store.ts:260` | `concludeExercise` row keeps `dirty` (no `dirty: false` in SQLite) | KILLED (1 test, `draft-store.test.ts` "takes it out of saved...") |
| M41 | `app/(tabs)/treinos/[cycleId]/[templateId].tsx:23` | detail route also calls `getDayExercises` | KILLED (1 test, `treinos-detail.test.tsx:116`) |
| M57 | `draft-store.ts:126` | reopening overwrites in-memory edits (`??=` -> `=`) | KILLED (1 test, `draft-store.test.ts:279`) |
| M05 | `outbox-repo.ts:63` | `nextDue` ignores `user_id` | KILLED in seconds: 4 tests, 3 suites, whole run about 10 s (no hang) |
| Ma | `outbox/index.ts:54-58` | remove the `purgeConfirmedDraftsOlderThan` call in `bindOutboxToSession` | KILLED (1 test, `outbox-session.test.ts:190` "deletes the old confirmed draft...") |
| Mb | `drafts-repo.ts:90` | purge drops `saved_version = concluded_version` (deletes unconfirmed) | KILLED (2 tests: `drafts-repo.test.ts`, `outbox-session.test.ts`) |
| Mc | `drafts-repo.ts:91` | purge ignores the 7-day cutoff (`date(?, '+1 days')`) | KILLED (2 tests) |
| Md | `domain/payload.ts:20` | payload keeps every blank position (no filter) | KILLED (1 test, only the all-empty "never --kg" case) |
| Md2 | `domain/payload.ts:20` | payload keeps blank positions unless all are blank (`"40--45kg"`, `"40--kg"`) | **SURVIVED** (1136/1136 pass): the amended TRAIN-13 examples are not asserted. Not equivalent: output differs from the amended spec. Gap G10 |
| Me | `outbox-repo.ts:171` | reconnect kick (`wakePending`) also resets `attempts` to 0 | KILLED (1 test, `outbox-repo.test.ts` "...keeping attempts") |
| Mf | `use-rest-timer.ts:9` | vibration tolerance 2 s -> 60 s | KILLED (1 test, `use-rest-timer.test.tsx:131`) |
| Mg | `use-rest-timer.ts:33` | tolerance boundary `>=` -> `>` (exactly 2000 ms vibrates) | **SURVIVED** (1136/1136 pass). Not equivalent: at exactly 2000 ms the spec ("até 2 s depois") says vibrate, the code does not. Gap G11 |

**Sensor depth**: P0 full manual fault injection. New run: 13 mutants (M13, M37, M41, M57, M05, Ma-Mg incl. Md2), **11 killed, 2 survived** (Md2, Mg). Combined with the first run: 57 + 8 valid distinct mutants, the 4 first-run survivors now killed; the two survivors are new and both are boundary/example pins on the spec amendments.
Iteration-1 outcome (superseded by iteration 2 above): the strict no-survivor rule was not met; both survivors were test-only gaps (production already matched the amended text, except the 1 ms boundary of Mg).

---

## Code Quality

| Check | Status |
| ----- | ------ |
| Minimum code, no features beyond the spec | OK (dead export `eraseResponseCache` removed in 2ad5878) |
| Surgical changes (diff outside training touches `home-placeholder`, `use-login`, `endpoints/auth|parse`, `use-countdown`, root/tabs layouts for the feature) | OK |
| Matches existing patterns (AD-002/003/004, theme tokens, `AppApiError`) | OK |
| Spec-anchored outcome check | OK for 63/65; TRAIN-13 and TRAIN-50 partial (G10, G11) |
| Tests map to ACs; no unclaimed tests | OK (titles carry TRAIN ids; theme/hex scans are tied to the brand rule) |
| Per-layer expectation (domain 1:1, routes happy+edge+error) | OK |
| Guidelines followed: `CLAUDE.md` (typecheck/lint/test, `src/app` routes only, Portuguese copy), `AGENTS.md` | OK |

### Security and hygiene review (`git diff 6e334ea..HEAD -- src`, re-checked on `88bb389..HEAD -- src`)

- Hard-coded secrets, URLs or IPs added: none (grep of added lines for `http(s)://`, IPv4, `password`, `secret`, `token` hit only comments and the `token` counter in `outbox/index.ts`).
- Hard-coded colors in `src/features`, `src/app`, `src/components`, `src/hooks`: none (hex/`rgb(` grep empty; per-component theme tests exist).
- `axios` import outside `src/services/api` and `src/services/endpoints`: none.
- Secrets through `useQuery`/`useMutation` (AD-002): none. Only `useScheduleTraining` (`use-schedule.ts:39`, variables are `training_date/template_id/cycle_id`) and three read queries in `queries.ts:116,128,141`; query keys are ids and dates (`queries.ts:23-27`, asserted at `integration/training-hygiene.test.ts:197-204`).
- SQL outside `src/services/local-store`: none.
- `console.*` in `src/`: none.

Re-check of `88bb389..HEAD -- src` (3 files): added lines contain no URL, IP, secret, hex/`rgb(` color or `console.*`; `axios` is imported only in `src/services/api/*`; SQL strings exist only in `src/services/local-store/*`. Note: `git worktree list` also shows a stale detached worktree from an earlier session (`.../231588211186/scratchpad/verifier-wt2`), not created here, left untouched.

**Violations: none.**

---

## Gaps (ranked) and Fix Plans

Closed since the first report: G1 (TRAIN-23 wiring, 2794c09), G2 (178a33b), G3 (a3c4624), G4 (64781bb), G5 (9b67835), G8 and G9 (a4a8f36, 2ad5878), G6 and G7 spec decisions (f0f8a8a). Open:

| Rank | Gap | Requirement | Evidence | Priority |
| ---- | --- | ----------- | -------- | -------- |
| G10 | The amended partial-pyramid examples are not asserted: `["40","","45"]` -> `"40-45kg"` and `["40","",""]` -> `"40kg"` | TRAIN-13 (and TRAIN-06 round trip) | mutant Md2 survived; `payload.test.ts:20-22` covers only the all-empty case | Major (user-decided spec value without a test) |
| G11 | The 2 s vibration boundary is not pinned (exactly 2000 ms): code does not vibrate at 2000 ms, spec says "até 2 s depois" | TRAIN-50 | mutant Mg survived; `use-rest-timer.ts:33` `>=`; tests use 1.5 s and 10 s | Minor (decide `>=` vs `>` and add a test at 2000 ms) |
| G12 | TRAIN-28 "counter kept" is asserted at repo level (`wakePending`) and the immediate retry at engine level, but no test shows the next failure after a kick using the next delay (15 s after attempts 1) | TRAIN-28 | `outbox-engine.test.ts:904-912` asserts only `sent` length and row removal | Minor |
| G13 | Past-date workout "registers the same way": no test, no guard (unchanged) | spec edge case | no code blocks it | Cosmetic |

### Fix tasks

- **F8 (G10)**: in `tests/training/payload.test.ts` add `buildPayload(5, pyramid, ['40','','45'], ...)` -> `'40-45kg'` and `['40','',''] -> '40kg'`; optionally the draft-store conclusion path. Verify: Md2 killed.
- **F9 (G11)**: decide the boundary (spec "até 2 s" suggests vibrating at exactly 2000 ms, i.e. `> ON_TIME_MS`), align `use-rest-timer.ts:33` or the spec, and add a test at `T0 + 45_000 + 2000`. Verify: Mg killed.
- **F10 (G12, optional)**: after `kick({resetWait:true})` fail again and assert `next_attempt_at = now + 15_000`.

---

## Manual device checks still pending

Not run here (no device, no real backend):

1. Expo Go with a real backend: open `training/<hoje>`, adjust loads, tick sets, "Concluir exercício", watch the progress bar.
2. Airplane mode: conclude two exercises, see "Pendente de envio", restore the network, see "Salvo no servidor" and the same values in the web app.
3. Force-close the app with pending and "Enviando…" items, reopen, check restore and resend.
4. Real vibration and screen-awake behavior of the rest timer, including app to background and back (TRAIN-47..50).
5. Sign-out dialog on a real device offline and online (Android back button and outside tap on the dialog).
6. Slow connection/timeouts against the real backend (429 `Retry-After`, 5xx).

---

## Requirement Traceability Update

| Requirement | Previous Status | New Status |
| ----------- | --------------- | ---------- |
| TRAIN-01..TRAIN-12, TRAIN-14..TRAIN-22, TRAIN-24..TRAIN-49, TRAIN-51..TRAIN-65 | Verified (first report) / Needs Fix (TRAIN-23) | Verified (device checks pending for the on-device parts above); TRAIN-23 now Verified |
| TRAIN-13, TRAIN-50 | Verified | Verified in behavior, test gap open (F8, F9) |

---

## Summary

**Overall** (iteration 1, superseded): PASS-WITH-GAPS, waiting on F8 and F9, which iteration 2 confirms landed

**Spec-anchored check**: 63/65 requirements matched the spec outcome with exact assertions; 2 partial (TRAIN-13, TRAIN-50); 0 requirements without behavior
**Sensor**: 13/13 re-run mutants valid, 11 killed, 2 survived (Md2 `payload.ts:20`, Mg `use-rest-timer.ts:33`); all four first-run survivors and M05 killed
**Gate**: typecheck, lint, expo-doctor (20/20) green; 1136/1136 tests passed (76 suites)

**What works**: TRAIN-23 is wired and tested through the session binding (old confirmed draft deleted; never-concluded, queued, newer-conclusion, recent and other-user rows kept; a failing purge never blocks the outbox). 4xx never serves the stored copy; SQLite `dirty` and memory-wins-after-failed-write are asserted; the detail route reads only the cycle list; the outbox no longer spins on a foreign row; the sign-out singular text and the reconnect counter are pinned.

**Issues found**: G10 to G13 above.

**Next steps**: F8 and F9 (two small test additions), then re-verify (iteration 2 of 3).

**validate_state.py** (iteration 1): exited 1 (verdict is FAIL) while Md2 and Mg survived; see iteration 2 for the closing run.
