# training-execution Validation

## Validation: training-execution - FAIL (1 requirement without production wiring, 4 surviving mutants)

**Date**: 2026-12-04
**Spec**: `.specs/features/training-execution/spec.md` (TRAIN-01..TRAIN-65)
**Diff range**: `6e334ea..HEAD` (HEAD = a178166, 59 commits incl. fix dfb01b7, 50 files under `src/`, plus `tests/`, `jest.config.js`)
**Verifier**: independent sub-agent (author != verifier); real tree never mutated, sensor ran in a scratch `git worktree`.

Verdict in one line: 64 of 65 requirements have evidence whose asserted value equals the spec outcome. TRAIN-23 (purge of old confirmed drafts when the app opens) has a tested repository function but no production caller, so the behavior does not exist. Four mutants survive. Gates are green.

---

## Task Completion

tasks.md has 58 tasks (T1-T58), every one `**Status**: Done` (58 matches of `**Status**: Done`; no unchecked task box). STATE.md Handoff says Execute complete, validation pending. Working tree was clean at start (`git status --porcelain` empty), no stash, one branch (`main`).

---

## Gate Check

- **Gate command** (Build gate, tasks.md): `npm run typecheck && npm run lint && npm test && npx expo-doctor`
- **typecheck**: exit 0. **lint** (`expo lint`): exit 0, 0 warnings. **expo-doctor**: 20/20 checks passed.
- **npm test**: 76 suites passed / 76; **1125 tests passed / 1125**, 0 failed, 0 skipped (no `.skip`/`.only`/`xit`/`todo` in `tests/`; the two grep hits in `tests/training/use-rest-timer.test.tsx:164,197` are the hook's `skip()` action).
- **Test count before feature**: 494 (mobile-auth floor, spec/tasks.md). After: 1125. Delta +631. No test deleted or weakened in the diff range (`git diff 6e334ea..HEAD -- tests` adds files and extends `jest.config.js`/setup only).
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
| TRAIN-13 | `actual_weight` `"40-42.5-45kg"` / `"40"` / `""`, `sets_completed`=ticked, `reps_completed`=`planned_reps` | `training/payload.test.ts:7-39` (exact strings, `toEqual` of the whole body at `:34`); `training/draft-store.test.ts:326-333` exact JSON (M20, M44, M45, M52 killed) | `domain/payload.ts:13-33` | PASS; partial pyramid is a SPEC-GAP (see Gaps, G6) |
| TRAIN-14 | all exercises confirmed -> "Treino concluído" | `routes/training-route.test.tsx:333-349` `findByText('Treino concluído')`, absent while one is unsaved; `training/use-workout.test.tsx:152`; `training/draft-store.test.ts:471` | `app/training/[date].tsx:89-100`, `draft-store.ts:226-229` | PASS |
| TRAIN-15 | edit of a concluded exercise leaves "saved", needs Concluir again | `local-store/drafts-repo.test.ts:85-90` `toMatchObject({saved_version:2,dirty:1})`; `:97-102` re-conclusion `dirty:0`; `training/draft-store.test.ts:371-392` (`statusOf toBe('not_done')`, DB `dirty` 1, then `'pending'`); `:394-407` edit between conclusion and 2xx stays unsent (`dirty:true`, `statusOf not 'saved'`, DB dirty 1) (M01 revert of dfb01b7: killed; M24, M38 killed) | `draft-store.ts:168`, `drafts-repo.ts:62-75`, `exercise-status.ts:15` | PASS (DB value after re-conclusion not asserted at store level: surviving M37, G3) |
| TRAIN-16 | write SQLite before changing memory/indicators | `training/draft-store.test.ts:98-143` (write observed before the memory flips) | `draft-store.ts:161-181,253-264` | PASS |
| TRAIN-17 | reopen restores loads, checks, concluded over server data | `training/draft-store.test.ts:157-181`; `training/use-workout.test.tsx:163-172` | `draft-store.ts:85-134` | PASS |
| TRAIN-18 | drafts keyed by `user.id`, only the current user's shown and sent | `local-store/drafts-repo.test.ts:69,116`; `training/draft-store.test.ts:202`; `local-store/outbox-repo.test.ts:107,144,191,358`; `training/outbox-engine.test.ts:616-645` (`weights() toEqual(['1:40'])`, rows of u2 untouched); `training/use-day-exercises.test.tsx:151`; `training/use-cycle-trainings.test.tsx:158` (M05, M14 killed) | every repo function takes `userId` (`drafts-repo.ts:9,21`, `outbox-repo.ts:20,61`, `response-cache-repo.ts:19`) | PASS |
| TRAIN-19 | write fails: keep memory, "Não foi possível guardar no aparelho. Não feche o app.", not pending | `training/draft-store.test.ts:265-299` (`saveError`, queue empty), `:344-356` rollback; `training/exercise-card.test.tsx:242-247` exact text | `draft-store.ts:15,172-180,266`, `exercise-card.tsx:89-93` | PASS |
| TRAIN-20 | on open with session and connection, GET today in background, store, ignore 404 | `training/use-training-sync.test.tsx:52-59,68-92,123-133`; `training/use-cycle-trainings.test.tsx` prefetch cases | `queries.ts:159-166`, `use-training-sync.ts:21-31`, `app/(tabs)/_layout.tsx:9` | PASS |
| TRAIN-21 | offline with stored response: show it with "Dados de <data e hora>" | `routes/training-route.test.tsx:206-212` `getByText('Dados de 03/12/2026 09:05')`, `:214-218` absent for network data; `training/use-day-exercises.test.tsx:107-139` (also 5xx) | `queries.ts:69-93`, `app/training/[date].tsx:106-108` | PASS |
| TRAIN-22 | offline, nothing stored: "Sem conexão e este treino ainda não foi baixado." | `training/use-workout.test.tsx:230-237` `message toBe(...)`; `routes/training-route.test.tsx:144`; `training/use-day-exercises.test.tsx:140-150` | `use-workout.ts:17,61` | PASS |
| TRAIN-23 | on app open delete confirmed drafts older than 7 days, keep pending/attention | Repo only: `local-store/drafts-repo.test.ts:124-160` (`deletes confirmed drafts more than 7 days old and keeps the rest`; M32, M39 killed) | `services/local-store/drafts-repo.ts:82` is defined but **has no caller in `src/`** (grep `purgeConfirmedDraftsOlderThan`: only the definition and the tests) | **GAP**: no production trigger on app open (fix F1) |
| TRAIN-24 | enqueue key `user:schedule:exercise`, payload of TRAIN-13, keep newest per key | `local-store/outbox-repo.test.ts:45-77` (single row, newest payload, version+1; M07 killed); `training/draft-store.test.ts:357-368` | `outbox-repo.ts:20-37`, `draft-store.ts:253-264` | PASS |
| TRAIN-25 | one at a time, enqueue order | `training/outbox-engine.test.ts:141-235` (`maxInFlight`, order); `integration/training-journeys.test.tsx:147-176` `keysOf() toEqual(['10:1','10:2'])` (M27 killed) | `outbox/engine.ts:154-177`, `outbox-repo.ts:61-69` | PASS |
| TRAIN-26 | "Salvo no servidor" only after 2xx | `training/outbox-engine.test.ts:235-247` (in flight: `saved_version:0`; after: `saved_version:1`), `:249-258`, `:449`; `training/status-badge.test.tsx:30`; `integration/training-journeys.test.tsx:147-196`; success criterion: `:184-196` (M03, M04 killed) | `engine.ts:142-151`, `exercise-status.ts:13-16`, `status-badge.tsx:6-12` | PASS |
| TRAIN-27 | five states with exact labels | `training/status-badge.test.tsx:5-42` (`Não concluído`, `Pendente de envio`, `Enviando…`, `Salvo no servidor`, `Precisa de atenção`); `training/exercise-status.test.ts:1-37` | `status-badge.tsx:6-12`, `exercise-status.ts` | PASS |
| TRAIN-28 | retry network/timeout/408/429/5xx at 5 s, 15 s, 45 s, 2 min, then 5 min; wait restarts on reconnect and foreground | `training/backoff.test.ts:4-12`; `training/classify.test.ts:8-22`; `training/outbox-engine.test.ts:340-383` (`next_attempt_at: start+5_000`, `+15_000`, `+45_000`, boundary `4_999`/`1` ms), `:401-410` 429 `60_000`; `training/connectivity.test.tsx:94-145` `kick toHaveBeenCalledWith({resetWait:true})`; `training/outbox-engine.test.ts:876-905` (M17, M22, M36, M48 killed) | `backoff.ts`, `classify.ts:20-24`, `engine.ts:122-123,247-261`, `connectivity.ts:34-47` | PASS; "reiniciando a espera" meaning is a SPEC-GAP (G7) |
| TRAIN-29 | 400/404/422/other 4xx (not 401/408/429): attention, no auto retry, text "Este exercício não pôde ser salvo. Toque para tentar de novo." | `training/classify.test.ts:24-31`; `training/outbox-engine.test.ts:465-500` (`status:'attention', last_status:status`, `sent` length stays 1 after 24 h); `training/exercise-card.test.tsx:266-275` exact text (M08, M09, M54 killed) | `classify.ts:23`, `engine.ts:119-120`, `exercise-card.tsx:95-103` | PASS |
| TRAIN-30 | Tentar de novo: back to pending and send | `training/draft-store.test.ts:409-440`; `local-store/outbox-repo.test.ts:177-190` (`attempts 0`, due now) | `draft-store.ts:318-338`, `outbox-repo.ts:112-118` | PASS |
| TRAIN-31 | Descartar: delete item and draft, show "Não concluído" | `training/draft-store.test.ts:441-468` (M58 killed); `training/exercise-card.test.tsx:277-285` | `draft-store.ts:341-364` | PASS |
| TRAIN-32 | 401 token: refresh acts; if session ends keep item pending, no attempt counted | `training/classify.test.ts:32`; `training/outbox-engine.test.ts:503-565` `toMatchObject({status:'pending',attempts:2,next_attempt_at:1234,sent_version:null})`, loop stops (M10 killed) | `classify.ts:17`, `engine.ts:117-118,172-174` | PASS |
| TRAIN-33 | re-conclusion during a send queued after it, never two requests of one key | `training/outbox-engine.test.ts:273-338` (`maxInFlight 1`, `weights() toEqual(['1:40','1:45'])`, `saved_version:1,concluded_version:2`); `local-store/outbox-repo.test.ts:87-99,200-232`; `integration/training-journeys.test.tsx:198-226` (M21, M26, M35 killed) | `outbox-repo.ts:20-37,125-143`, `engine.ts:114-116,194-212` | PASS |
| TRAIN-34 | on open resume pending, `sending` treated as pending | `training/outbox-engine.test.ts:574-614`; `local-store/outbox-repo.test.ts:247-269`; `routes/tabs-layout.test.tsx:73-82`; `integration/training-journeys.test.tsx:198-246` | `engine.ts:229-244`, `outbox-repo.ts:152-158`, `use-training-sync.ts`, `app/(tabs)/_layout.tsx:9` | PASS |
| TRAIN-35 | offline notice "Sem conexão. Seus registros ficam no aparelho e são enviados quando a conexão voltar." | `training/offline-banner.test.tsx:11-27` `MESSAGE` exact; `training/connectivity.test.tsx:78-92`; `routes/training-route.test.tsx:221`; journeys `:147-153` (M49 killed) | `offline-banner.tsx:7-26`, `connectivity.ts:11-27` | PASS |
| TRAIN-36 | different user signs in: erase other user's drafts, queue, cache | `training/outbox-session.test.ts:96-155`; `local-store/user-data.test.ts:50-58`; `integration/training-journeys.test.tsx:306-336` (`rowCount('outbox','7') toBe(0)`, `posts() toHaveLength(0)`); (M06 killed) | `outbox/index.ts:39-45`, `user-data.ts:13-17` | PASS |
| TRAIN-37 | session ends by expiry/trainer: keep data, send nothing until same user signs in | `training/outbox-session.test.ts:173-225`; `training/outbox-engine.test.ts:647-715`; `routes/tabs-layout.test.tsx:84-100` (rows `total toBe(1)`) (M28 killed) | `outbox/index.ts:37-38`, `engine.ts:214-221` | PASS |
| TRAIN-38 | no payload or tokens in logs, routes, params, error messages | `integration/training-hygiene.test.ts:148-163` (console capture over the whole flow, self-check at `:149`), `:165-189` (500, 422 echoing the load, network, timeout), `:191-206` (route is `/training/<date>`, `queryKeys toEqual([['exercises', DATE]])`), `:208-229` (SQLite holds no token/password) | no `console.*` in `src/` (grep clean) | PASS |
| TRAIN-39 | dialog with count and "Tentar enviar agora" / "Sair e descartar" / "Cancelar", session kept | `training/use-sign-out.test.tsx:70-83` `title toBe('3 registros não enviados')`, `labels toEqual(['Cancelar','Tentar enviar agora','Sair e descartar'])`, `mockEnd not.toHaveBeenCalled()`; `auth/home-placeholder.test.tsx:156`; `training/sign-out.test.ts:58-69` (M11 killed) | `use-sign-out.ts:37-91`, `sign-out.ts:8-10` | PASS |
| TRAIN-40 | send now; all confirmed -> end session; else dialog again with remaining count | `training/use-sign-out.test.tsx:96-150` (`mockFlush toHaveBeenCalledWith(20000)`, `mockEnd toHaveBeenCalledWith('user')`; remaining case `title toBe('1 registro não enviado')`, stored count trusted over the flush number); `integration/training-journeys.test.tsx:270-285`; `training/outbox-engine.test.ts:756-870` (M43 killed) | `use-sign-out.ts:65-84`, `engine.ts:262-277` | PASS |
| TRAIN-41 | offline: only "Sair e descartar" and "Cancelar", text "Os N registros não enviados serão perdidos." | `training/use-sign-out.test.tsx:152-165` `labels toEqual(['Cancelar','Sair e descartar'])`, `message toBe('Os 3 registros não enviados serão perdidos.')`, `mockFlush not.toHaveBeenCalled()`; `:167-175` singular (M12 killed) | `use-sign-out.ts:11-17,61-64` | PASS for N>=2; singular `'O 1 registro não enviado será perdido.'` is not defined by the spec: SPEC-GAP (G7) |
| TRAIN-42 | Sair e descartar: erase drafts, queue, cache, then end session | `training/use-sign-out.test.tsx:178-188` `countRows('outbox') toBe(0)`, `mockEnd toHaveBeenCalledWith('user')`; `training/sign-out.test.ts:71-98` (erase failure never blocks the sign-out); `local-store/user-data.test.ts:36-48`; journeys `:287-303` (M25, M29 killed) | `sign-out.ts:16-24`, `user-data.ts:6-10` | PASS |
| TRAIN-43 | nothing unsent: erase drafts and cache, end session without the unsent dialog | `training/use-sign-out.test.tsx:201-235` (keeps `'Sair da conta?'`, Sair erases drafts `countRows('drafts') toBe(0)`); `training/sign-out.test.ts:100-110`; `auth/home-placeholder.test.tsx:175` | `use-sign-out.ts:55-58`, `sign-out.ts` (uses `eraseUser`; `eraseResponseCache` at `user-data.ts:20` is unused, G9) | PASS |
| TRAIN-44 | `<n>seg` in `details` gives the rest; else no timer | `training/rest.test.ts:3-22` (`'45seg de Descanso'` -> 45, null cases); `training/exercise-card.test.tsx:191` | `domain/rest.ts:1-10` | PASS |
| TRAIN-45 | marking a non-last set starts the countdown with seconds shown | `training/exercise-card.test.tsx:163-198` (not last starts, last/untick/no-rest do not); `training/rest-timer.test.tsx:13-33`; `training/use-rest-timer.test.tsx:56-93` (M50 killed) | `exercise-card.tsx:39-43`, `use-rest-timer.ts:23-25` | PASS |
| TRAIN-46 | seconds derived from the end instant, not ticks | `training/use-rest-timer.test.tsx:73-83` (clock jump shows on next read); `hooks/use-countdown.test.tsx` `rounds up: 90.5 s left reads 91` (M16 killed) | `use-rest-timer.ts:17-20`, `hooks/use-countdown.ts:11-36` | PASS |
| TRAIN-47 | at 0 vibrate once, "Descanso concluído" | `training/use-rest-timer.test.tsx:95-128` (vibrates exactly once); `training/rest-timer.test.tsx:47-59` | `use-rest-timer.ts:28-39`, `rest-timer.tsx:26` | PASS |
| TRAIN-48 | Pular descanso ends without vibrating | `training/use-rest-timer.test.tsx:158-171`; `training/rest-timer.test.tsx:36-44` | `use-rest-timer.ts:26`, `rest-timer.tsx:29` | PASS |
| TRAIN-49 | screen awake while focused and counting; released on leave/end | `training/use-rest-timer.test.tsx:173-245` (tag `'rest'`, release on end/skip/blur/unmount) (M51 killed) | `use-rest-timer.ts:41-49` | PASS |
| TRAIN-50 | back to foreground: recompute from end instant; already passed -> "Descanso concluído" without vibrating | `training/use-rest-timer.test.tsx:130-156` (`more than 2 s ago`: no vibration; `less than 2 s late`: vibrates) (M34 killed) | `use-rest-timer.ts:9,33` | PASS for "already passed" beyond 2 s; the 2 s tolerance is not in the spec: SPEC-GAP (G7) |
| TRAIN-51 | timer not stored nor sent | `training/use-rest-timer.test.tsx:246-260` (no database call; source imports no repo/queue/endpoint) | `use-rest-timer.ts` (state is only `endsAt`) | PASS |
| TRAIN-52 | Treinos tab: GET cycle-trainings, list active cycles with trainings | `training/cycle-list.test.tsx:66-90`; `routes/treinos-index.test.tsx:102-118`; `routes/tabs-layout.test.tsx:57-63` (`['Início','Treinos']`); `api/diary-endpoints.test.ts` schema | `queries.ts:127-137`, `cycle-list.tsx:17-97`, `app/(tabs)/_layout.tsx:23-26` | PASS |
| TRAIN-53 | detail: name, level, frequency, exercise count, times scheduled, cycle period, from `cycle-trainings`; no other endpoint | `training/training-detail.test.tsx:51-61` `getByText('Agendado 2 vezes')`, `'8 exercícios'`, `'Ciclo Ciclo Força: 01/12/2026 a 31/12/2026'`; `routes/treinos-detail.test.tsx:105-126` | `training-detail.tsx:41-55`, `app/(tabs)/treinos/[cycleId]/[templateId].tsx:23-27` (reads `useCycleTrainings` only) | PASS for the shown metadata; "no other endpoint" is not asserted: mutant M41 survived (G4) |
| TRAIN-54 | no active cycle: "Nenhum ciclo ativo. Fale com seu treinador." | `training/cycle-list.test.tsx:101-107` `getByText(...)`; `api/diary-endpoints.test.ts:254` empty list valid | `cycle-list.tsx:61` | PASS |
| TRAIN-55 | load fails with stored list: list with "Atualizado há <tempo>" and "Tentar de novo" | `training/cycle-list.test.tsx:111-128` `getByText('Atualizado há 5 min')`, refetch called; `training/use-cycle-trainings.test.tsx` (network and 5xx fall back; M42 killed) | `queries.ts:55-57,69-93`, `cycle-list.tsx:54-59`, `domain/dates.ts:21-29` | PASS; the 4xx exclusion is untested: mutant M13 survived (G2) |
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

**Status**: 64 PASS, 1 GAP (TRAIN-23). Spec-precision gaps flagged: TRAIN-13 (partial pyramid), TRAIN-28 (wait restart), TRAIN-41 (singular), TRAIN-50 (2 s tolerance).

### Known items examined explicitly

1. **T8 partial pyramid load** (`domain/payload.ts:20-24`): the spec defines `"40-42.5-45kg"` and `""` only. Empty entries are dropped, so `['40','','45']` becomes `"40-45kg"` (positions lost) and `['40','','']` becomes `"40kg"`, which `prefillLoads` (`domain/loads.ts:41-42`) later repeats as 40 on all three sets. The only test is the all-empty case (`training/payload.test.ts:20-22`). Spec-precision gap plus a missing test (G6).
2. **dfb01b7 `markDraftSaved` never clears `dirty`** (`drafts-repo.ts:62-75`): proven at repo level (`local-store/drafts-repo.test.ts:85-90`, `:97-102`), at store level for the edit-between-conclusion-and-2xx case (`training/draft-store.test.ts:394-407`, DB dirty 1 at `:405-406`), and mutant M01 (restore the `dirty` clear) is killed by three tests. A re-conclusion clearing `dirty` in memory is asserted (`draft-store.test.ts:381`), but the value written to SQLite by `concludeExercise` is not: mutant M37 (`draft-store.ts:260` drops `dirty: false`) survived. After an app restart that draft would load `dirty` and show "not concluded" even though the server has it (G3).
3. **Attention UI in ExerciseCard** (TRAIN-29..31): texts match the spec exactly (`exercise-card.tsx:98` "Este exercício não pôde ser salvo. Toque para tentar de novo.", `:100` "Tentar de novo", `:101` "Descartar"), shown only for `attention` (`tests/training/exercise-card.test.tsx:277-285`), wired to retry/discard (`:266-275`). Acceptable placement.
4. **TRAIN-28 `kick({resetWait:true})`** on reconnect/foreground (`connectivity.ts:39,46`, `engine.ts:247-261`): waiting items become due now (`wakePending`, attempts kept). Tested at engine (`outbox-engine.test.ts:886-905`) and connectivity level. Spec says "reiniciando a espera" without saying whether the 5 s/15 s/... curve restarts; the implementation retries immediately and keeps the attempt counter (G7).
5. **Offline fallback only on network and 5xx** (`queries.ts:55-57`): positive cases tested (network, 5xx); no test that a 4xx with a stored copy does not serve it (M13 survived). Notable case: a 404 for a day that has a stored copy would be served stale by `readThrough` before `loadDay` maps 404 to "none" (G2).
6. **Sign-out dialog texts** (TRAIN-39..43): titles, labels, order, styles and messages asserted exactly (see table). Only N=1 wording is unspecified.
7. **TRAIN-53 metadata only**: the route reads only `useCycleTrainings` (`[templateId].tsx:23`); no `getDayExercises` call exists. The route test mocks `getDayExercises` to reject (`routes/treinos-detail.test.tsx:97`) but never asserts it is not called, so M41 survived.
8. **Global NetInfo mock**: does not hide behavior (see Gate Check).

---

## Edge Cases and Success Criteria

- [x] `exercises` empty: "Este treino não tem exercícios." (`training/use-workout.test.tsx:259-267`; prod `use-workout.ts:16,63`).
- [x] Response outside the schema: "Não foi possível carregar o treino.", no partial data (`use-workout.test.tsx:240-249`; `use-day-exercises.test.tsx:161-171`).
- [x] Server weights differ from the draft: draft wins (`use-workout.test.tsx:163-172`; but see M57 below).
- [x] Same exercise concluded twice: one queue item (`training/draft-store.test.ts:357-368`; `local-store/outbox-repo.test.ts:72-78`).
- [x] `planned_sets` 0 or null, not a pyramid: 1 set (`training/loads.test.ts:28-33`).
- [x] App closed while "Enviando…": resent at next open (`integration/training-journeys.test.tsx:199-226`; `training/outbox-engine.test.ts:574`).
- [ ] Past-date workout "registers the same way": no test and no code that blocks it; nothing to verify beyond absence of a guard.
- Success criteria: fake-clock queue test (coalescing, growing wait, 4xx no retry, restart) present (`training/outbox-engine.test.ts`); no "Salvo no servidor" before 2xx (`status-badge.test.tsx:30`, `training-journeys.test.tsx:184-196`); other user's draft/queue/cache never shown or sent (`training-journeys.test.tsx:306-336`, `outbox-session.test.ts:96`); sign-out count and discard (`use-sign-out.test.tsx:70-200`). The first criterion (Expo Go, airplane mode, real backend) needs a device (pending, below).

---

## Discrimination Sensor

Scratch: temporary `git worktree` at HEAD, `node_modules` symlinked, full suite (`npx jest`, 1125 tests) per mutant, file restored with `git checkout` after each run; worktree then removed and pruned. Depth: P0 (auth scoping, state integrity, offline sync): 58 mutants attempted, 57 valid (M33 was a malformed edit that did not change behavior, discarded and redone as M39).

| # | File:line | Mutation | Result |
| - | --------- | -------- | ------ |
| M01 | `local-store/drafts-repo.ts:71` | markDraftSaved also sets `dirty = 0` (revert of dfb01b7) | KILLED (3 tests; `draft-store.test.ts` TRAIN-15 edit survives confirmation) |
| M02 | `drafts-repo.ts:71` | saved_version overwritten instead of `MAX` | KILLED (`drafts-repo.test.ts` "does not lower saved_version") |
| M03 | `outbox/engine.ts:142` | draft marked saved before the request | KILLED (15 tests) |
| M04 | `engine.ts:122` | failure path also marks saved | KILLED (3 tests) |
| M05 | `outbox-repo.ts:63` | `nextDue` ignores `user_id` (sends other user's rows) | KILLED by hang: the engine spins on a foreign row and the suite did not finish in 150 s (the focused test `outbox-engine.test.ts:616` is the one that hangs). A kill, but not a fast assertion failure (G8) |
| M06 | `user-data.ts:15` | `purgeOtherUsers` is a no-op | KILLED (5 tests) |
| M07 | `outbox-repo.ts:26` | coalescing keeps the older payload | KILLED (10 tests) |
| M08 | `outbox/classify.ts:23` | 422 retried instead of attention | KILLED (8 tests) |
| M09 | `classify.ts:23` | 408 treated as attention | KILLED (2 tests) |
| M10 | `engine.ts:118` | 401 pause increments attempts | KILLED (2 tests) |
| M11 | `use-sign-out.ts:55` | sign-out gate skips the pending check | KILLED (12 tests) |
| M12 | `use-sign-out.ts:61` | offline dialog offers "Tentar enviar agora" | KILLED (4 tests) |
| M13 | `queries.ts:56` | cache fallback also on 4xx (`>= 400`) | **SURVIVED** |
| M14 | `response-cache-repo.ts:20` | read ignores `user_id` | KILLED (3 tests) |
| M15 | `components/exercise-card.tsx:62` | suggested weight altered instead of the server string | KILLED (2 tests) |
| M16 | `hooks/use-countdown.ts:31` | `ceil` -> `floor` of the end-instant math | KILLED (1 test) |
| M17 | `outbox/backoff.ts:1` | 15 s step changed to 10 s | KILLED (3 tests) |
| M18 | `use-schedule.ts:53` | offline schedule allowed | KILLED (2 tests) |
| M19 | `domain/dates.ts:5` | local date via UTC (off-by-one) | KILLED (2 tests, `day-picker.test.tsx:70`) |
| M20 | `domain/payload.ts:21` | bodyweight sent as `"0"` | KILLED (2 tests) |
| M21 | `outbox-repo.ts:28` | enqueue over an in-flight row resets it to pending (double send) | KILLED (1 test) |
| M22 | `engine.ts:248` | `resetWait` ignored | KILLED (1 test) |
| M23 | `domain/loads.ts:15` | pyramid needs 3 values | KILLED (2 tests) |
| M24 | `domain/exercise-status.ts:15` | "saved" ignores `dirty` | KILLED (3 tests) |
| M25 | `user-data.ts:3` | `eraseUser` skips `response_cache` | KILLED (7 tests) |
| M26 | `outbox-repo.ts:133` | `remove` deletes newer versions (`>=`) | KILLED (5 tests) |
| M27 | `outbox-repo.ts:65` | queue ordered newest first | KILLED (10 tests) |
| M28 | `outbox/index.ts:37` | session end does not stop the outbox | KILLED (3 tests) |
| M29 | `sign-out.ts:19` | `signOutDiscarding` does not erase | KILLED (6 tests) |
| M30 | `components/video-links.tsx:7` | `http` accepted | KILLED (3 tests) |
| M31 | `domain/loads.ts:63` | no 999 clamp | KILLED (3 tests) |
| M32 | `drafts-repo.ts:6` | retention 7 -> 70 days | KILLED (3 tests) |
| M33 | `drafts-repo.ts:89` | malformed edit (no behavior change) | INVALID, discarded; replaced by M39 |
| M34 | `use-rest-timer.ts:33` | late end still vibrates | KILLED (1 test) |
| M35 | `engine.ts:116` | newer version not re-queued after a failed old send | KILLED (3 tests) |
| M36 | `engine.ts:122` | 429 `Retry-After` ignored | KILLED (1 test) |
| M37 | `draft-store.ts:260` | the draft row written by `concludeExercise` keeps `dirty` (not cleared in SQLite) | **SURVIVED** |
| M38 | `draft-store.ts:168` | edit after conclusion does not mark dirty | KILLED (2 tests) |
| M39 | `drafts-repo.ts:89-94` | retention purge also deletes drafts that still have a queue item | KILLED (1 test) |
| M40 | `use-workout.ts:52` | exercises not sorted by `order` | KILLED (1 test) |
| M41 | `app/(tabs)/treinos/[cycleId]/[templateId].tsx:23` | detail route also calls `getDayExercises` | **SURVIVED** |
| M42 | `queries.ts:56` | no cache fallback on 5xx | KILLED (2 tests) |
| M43 | `use-sign-out.ts:80` | session ends after send-now even with records left | KILLED (3 tests) |
| M44 | `domain/payload.ts:29` | `sets_completed` counts all sets | KILLED (2 tests) |
| M45 | `payload.ts:30` | `reps_completed` always null | KILLED (3 tests) |
| M46 | `draft-store.ts:196` | step 2 instead of 2.5 | KILLED (1 test) |
| M47 | `engine.ts:155` | engine sends while offline | KILLED (7 tests) |
| M48 | `backoff.ts:1` | 5 min cap -> 10 min | KILLED (3 tests) |
| M49 | `connectivity.ts:12` | `isInternetReachable: null` counts as offline | KILLED (4 tests) |
| M50 | `use-rest-timer.ts:24` | rest 10x too short | KILLED (6 tests) |
| M51 | `use-rest-timer.ts:42` | keep-awake not tied to focus | KILLED (2 tests) |
| M52 | `payload.ts:23` | pyramid payload without `kg` | KILLED (3 tests) |
| M53 | `loads.ts:42` | single value not repeated on prefill | KILLED (1 test) |
| M54 | `exercise-card.tsx:95` | attention block hidden | KILLED (1 test) |
| M55 | `use-schedule.ts:25` | 409 mapped to the generic text | KILLED (2 tests) |
| M56 | `use-schedule.ts:52` | double schedule tap allowed | KILLED (2 tests) |
| M57 | `draft-store.ts:126` | reopening overwrites in-memory edits with stored data (`??=` -> `=`) | **SURVIVED** |
| M58 | `draft-store.ts:352` | discard leaves the draft | KILLED (1 test) |

**Sensor depth**: P0 full manual fault injection (>= 5 required, 57 valid run).
**Result**: 57 valid mutants, **53 killed, 4 survived** (M13, M37, M41, M57). Survivors are gaps, none classified as an equivalent mutant: M57 differs from the original exactly when a SQLite write failed (TRAIN-19 keeps the edit only in memory), and no test reopens in that state.

---

## Code Quality

| Check | Status |
| ----- | ------ |
| Minimum code, no features beyond the spec | OK, except dead export `eraseResponseCache` (`user-data.ts:20`, never used; tested only) |
| Surgical changes (diff outside training touches `home-placeholder`, `use-login`, `endpoints/auth|parse`, `use-countdown`, root/tabs layouts for the feature) | OK |
| Matches existing patterns (AD-002/003/004, theme tokens, `AppApiError`) | OK |
| Spec-anchored outcome check | OK for 64/65; TRAIN-23 not implemented |
| Tests map to ACs; no unclaimed tests | OK (titles carry TRAIN ids; theme/hex scans are tied to the brand rule) |
| Per-layer expectation (domain 1:1, routes happy+edge+error) | OK |
| Guidelines followed: `CLAUDE.md` (typecheck/lint/test, `src/app` routes only, Portuguese copy), `AGENTS.md` | OK |

### Security and hygiene review (`git diff 6e334ea..HEAD -- src`)

- Hard-coded secrets, URLs or IPs added: none (grep of added lines for `http(s)://`, IPv4, `password`, `secret`, `token` hit only comments and the `token` counter in `outbox/index.ts`).
- Hard-coded colors in `src/features`, `src/app`, `src/components`, `src/hooks`: none (hex/`rgb(` grep empty; per-component theme tests exist).
- `axios` import outside `src/services/api` and `src/services/endpoints`: none.
- Secrets through `useQuery`/`useMutation` (AD-002): none. Only `useScheduleTraining` (`use-schedule.ts:39`, variables are `training_date/template_id/cycle_id`) and three read queries in `queries.ts:116,128,141`; query keys are ids and dates (`queries.ts:23-27`, asserted at `integration/training-hygiene.test.ts:197-204`).
- SQL outside `src/services/local-store`: none.
- `console.*` in `src/`: none.

**Violations: none.**

---

## Gaps (ranked) and Fix Plans

| Rank | Gap | Requirement | Evidence | Priority |
| ---- | --- | ----------- | -------- | -------- |
| G1 | `purgeConfirmedDraftsOlderThan` is never called; old confirmed drafts are never deleted on app open | TRAIN-23 | `drafts-repo.ts:82` has no caller in `src/` | Blocker (AC without behavior) |
| G2 | No negative test that a 4xx (400/403/404/422) with a stored copy is not served from cache; a 404 over a stored day would show stale data | TRAIN-21, TRAIN-55 | mutant M13 survived; `queries.ts:56,69-93` | Major |
| G3 | `concludeExercise` writing `dirty: false` to SQLite is not asserted (only memory and repo-level) | TRAIN-15 | mutant M37 survived; `draft-store.ts:260`; `draft-store.test.ts:381` | Major |
| G4 | "Detail calls no other endpoint" is not asserted | TRAIN-53 | mutant M41 survived; `routes/treinos-detail.test.tsx:97` mocks but never asserts `getDay` not called | Minor |
| G5 | Reopening a workout after a failed SQLite write loses the in-memory edit if memory-wins is broken | TRAIN-17, TRAIN-19 | mutant M57 survived; `draft-store.ts:126`, `draft-store.test.ts:230` | Minor |
| G6 | Partial pyramid payload is unspecified and untested: `['40','','45']` -> `"40-45kg"`, `['40','','']` -> `"40kg"` which re-prefills as 40 x3 | TRAIN-13, TRAIN-06 | `domain/payload.ts:20-24`, `loads.ts:41-42`, `payload.test.ts:20` | Minor (spec decision needed) |
| G7 | Spec gaps: meaning of "reiniciando a espera" (immediate retry with counter kept vs curve reset), singular text for N=1 in TRAIN-41, the 2 s on-time tolerance in TRAIN-50 | TRAIN-28, TRAIN-41, TRAIN-50 | `engine.ts:247-261`, `use-sign-out.ts:15-17`, `use-rest-timer.ts:9` | Minor |
| G8 | M05 is caught only by a suite hang (engine spins on a foreign row), not by a fast assertion | TRAIN-18 | `engine.ts:163-164` (`continue` when the claim fails) | Minor |
| G9 | Dead code `eraseResponseCache` | TRAIN-43 | `user-data.ts:20` | Cosmetic |

### Fix tasks

- **F1 (G1)**: call `purgeConfirmedDraftsOlderThan(db, userId, localIsoDate(new Date()))` when an authenticated session starts (after `purgeOtherUsers` in `bindOutboxToSession`, `outbox/index.ts:41`, or in `useTrainingSync`), failure-tolerant like the other purge. Verify: test through the wiring that a confirmed draft dated 8 days ago is gone after start and a pending/attention one stays. Done when TRAIN-23 has a production caller and a test that fails if the call is removed.
- **F2 (G2)**: in `tests/training/use-day-exercises.test.tsx` and `use-cycle-trainings.test.tsx`, add cases with a stored copy and a 400/403/422/404 answer: expect no `source: 'cache'` (404 -> `{status:'none'}`). Verify: M13 killed.
- **F3 (G3)**: in `tests/training/draft-store.test.ts:371-392`, after the second `concludeExercise`, assert `getDrafts(...)[0].dirty === 0`. Verify: M37 killed.
- **F4 (G4)**: in `routes/treinos-detail.test.tsx`, assert `getDay` and `getAvailable` were not called by the detail route. Verify: M41 killed.
- **F5 (G5)**: add a draft-store test: failed write keeps the edit in memory, reopen the same workout, assert the edit is still there. Verify: M57 killed.
- **F6 (G6, G7)**: decide in the spec the partial-pyramid payload, the wait-restart semantics, the N=1 text and the 50 tolerance; then add tests. Verify: spec text matches assertions.
- **F7 (G8, G9)**: optional hardening: make `drain` bail out when the claim of a foreign row fails twice; remove `eraseResponseCache` or use it.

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
| TRAIN-01..TRAIN-22, TRAIN-24..TRAIN-65 | Implementing | Verified (device checks pending for the on-device parts above) |
| TRAIN-23 | Implementing | Needs Fix (F1) |

---

## Summary

**Overall**: FAIL (not ready)

**Spec-anchored check**: 64/65 requirements matched the spec outcome; 1 gap (TRAIN-23); 4 spec-precision gaps flagged (TRAIN-13, 28, 41, 50)
**Sensor**: 53/57 valid mutants killed, 4 survived (M13, M37, M41, M57)
**Gate**: typecheck, lint, expo-doctor green; 1125/1125 tests passed (76 suites)

**What works**: offline queue, idempotent coalescing, user scoping and purge on login, sign-out gate, rest timer, cycle list and scheduling are all asserted on exact texts and values, and 53 of 57 injected faults, including every auth-scoping and state-integrity fault, are caught.

**Issues found**: F1 to F7 above.

**Next steps**: implement F1 (blocker) and F2-F3 (major), then re-verify (iteration 1 of 3).
