# schedule-in-diary Validation

**Date**: 2026-12-10
**Spec**: `.specs/features/schedule-in-diary/spec.md`
**Diff range**: `64de34c^..HEAD` (64de34c T2, 1addd38 T3, 66c756c T4), verified in isolated scratch worktrees at 66c756c. Server: `bebb9828` in `../DashboardMonitoramentoTreinos`, checked only for the asserted fields.
**Verifier**: independent sub-agent (author != verifier)

**Result**: PASS (round 2). Round 1 found 20 surviving mutants and no product defect. Tests were added for F1 to F7 (schema with real `exercises` bodies and nulls, first and last day of the cycle, one-training cycle, same-screen date change, choice cleared after success, failed reload keeping the old list as outdated, radiogroup, selection mark, disabled options and loading state while busy, absent text of the old Treinos controls). The author re-injected M03, M04, M06, M14, M20, M26, M27, M34, M71, M82 and M87 and each one now fails a test. M32, M40, M76 and M84 to M86 were not re-injected (low impact, covered by the new assertions on inspection).

---

## Task Completion

| Task | Status | Notes |
| ---- | ------ | ----- |
| T1 Estrutura no servidor (bebb9828, other repo) | Done | `tests/exercise_history/test_cycle_trainings_dates.py:64-78` asserts the exact list `[{exercise_name, category, planned_sets, planned_reps}]` in order, with `None` for missing sets and reps, and `len(exercises) == exercise_count`. `:80-83` (free workout has no `exercises`) is weak: `assertNotIn` on `free_training` passes vacuously when the key is absent. Server gate not re-run here (own tests) |
| T2 Treinos só mostra a estrutura (64de34c) | Done | Scope matches the task. The `[date].tsx` and `set-table.tsx` edits in the range belong to `workout-table` (d17a1e2), not to this feature |
| T3 Agendar no Diário (1addd38) | Done | |
| T4 Documentação (66c756c) | Done | CLAUDE.md "Treinos tab (structure only)" matches the code. Spec traceability still says "Implemented" for all 17 IDs (proposal at the end) |

---

## Spec-Anchored Acceptance Criteria

Evidence files: `D` = `tests/routes/diario-schedule.test.tsx`, `SD` = `tests/diary/schedule-day.test.tsx`, `US` = `tests/training/use-schedule.test.tsx`, `TD` = `tests/training/training-detail.test.tsx`, `CL` = `tests/training/cycle-list.test.tsx`, `TI` = `tests/routes/treinos-index.test.tsx`, `TR` = `tests/routes/treinos-detail.test.tsx`, `ST` = `tests/training/structure.test.ts`.

### P1: Treinos só mostra a estrutura

| ID | Spec-defined outcome | `file:line` + assertion | Result |
| -- | -------------------- | ----------------------- | ------ |
| SCHD-01 | No day picker, "Agendar", "Executar agora", list of dates, "Ver agendamentos" or "Agendado para hoje" in the list and in the detail | List: `CL:136-137` `queryByText('Agendado para hoje')` and `queryByText('Ver agendamentos')` null. `TI:126-127` same. Detail: `TD:135-141` `queryByText('Agendar treino')`, `queryByRole('button', {name:'Agendar'})`, `queryByRole('button', {name:'Executar agora'})`, `queryByText(/Agendado/)`, `queryByRole('radiogroup')` and `queryByRole('button')` all null. `TR:119-120` | GAP (partial). In the detail, "Ver agendamentos" and "Executar agora" as plain text, and the list of dates as text, are never asserted absent (M84, M85, M86 survive) |
| SCHD-02 | Tap a training opens the detail with level, frequency, cycle and exercise list | `CL:75-78` `onSelect` called with `(3, 6)`. `TI:106-109` `toHavePathname('/treinos/3/6')`. `TD:118-120` `Nível 2`, `3x por semana`, `Ciclo Ciclo Força: 01/12/2026 a 31/12/2026`. `TR:114-118` | PASS |
| SCHD-03 | Per exercise: name, group, "N séries", "N repetições" (pyramid as "10-12-15 repetições"), in the order of the training | `TD:150-156` order `['Supino reto','Remada baixa','Prancha']`, `getByText('Peito')`, `'4 séries · 10-12 repetições'`. `ST:5-7` `'4 séries · 10-12 repetições'`, `'3 séries · 15-12-10 repetições'`. `TR:117-118` | GAP (partial). Domain and component are exact, but no test feeds a real `cycle-trainings` body with `exercises` through `cycleTrainingsSchema` (M87, M88 survive) |
| SCHD-04 | Without `exercises`: "Disponível depois da atualização do servidor." in place of the list | `TD:184-186` `getByText('Disponível depois da atualização do servidor.')`. Schema side: `tests/api/diary-endpoints.test.ts:233-245` parses a legacy cycle without `exercises` (kills M69) | PASS |
| SCHD-05 | A missing sets, reps or group is omitted, no "null" or "—" | `ST:8-12` `{planned_sets:3, planned_reps:null}` is `'3 séries'`, `{0,''}` and `{null,null}` and `{}` are `null`. `TD:162-165` `queryByText(/null\|undefined\|—/)` null and `getByLabelText('Prancha')` | GAP (partial). A `null` category, sets or reps never goes through the schema in a test (M70, M71, M72 survive). The server really sends `None` (`test_cycle_trainings_dates.py:76`), so a wrong schema would break the whole Treinos list |
| SCHD-06 | Free workout shows "Você escolhe as atividades" instead of the list | `TD:194-197` `getByText('Você escolhe as atividades')`, `queryByText('Exercícios')` null, `queryByText(/Disponível depois/)` null. `tests/free-training/lists.test.tsx:34` | PASS |

### P1: Agendar e desagendar no Diário

| ID | Spec-defined outcome | `file:line` + assertion | Result |
| -- | -------------------- | ----------------------- | ------ |
| SCHD-10 | Today or future, no training, inside an active cycle: "Agendar treino", the trainings of the cycle, one to choose, button "Agendar" | `D:165-171` `findByText('Agendar treino')`, radios `Treino A, nível 1`, `Treino B, nível 2`, `Treino Livre`, `getByRole('button', {name:'Agendar'})`. `D:174-178` today. `D:199-202` two cycles listed by cycle name | GAP (partial). The inclusive limits of the cycle (`date === start_date`, `date === end_date`) are not tested (M03, M04 survive) |
| SCHD-11 | "Agendar" disabled while nothing is chosen | `D:171` `accessibilityState` `{disabled:true}`. `D:186` `{disabled:false}` after choosing | PASS |
| SCHD-12 | Tap asks to schedule the chosen training for the day and ignores further taps until the answer | `D:223` `toHaveBeenCalledWith({training_date:FUTURE, template_id:6, cycle_id:3})`. `D:239` and `D:244` `toHaveBeenCalledTimes(1)` after two taps. `US:215-216` `{ok:false, reason:'busy'}` and one call | PASS |
| SCHD-13 | "Treino agendado.", day and month read again, the training with "Abrir treino" | `D:224-226` `findByRole('button', {name:'Abrir treino'})`, `getByText('Treino agendado.')`, `queryByText('Agendar treino')` null. `D:227` day read at least twice. `US:181-188` invalidated keys include `['exercises','2026-12-04']`, `['calendar',2026,12]`, `['cycle-trainings']`, `['local-concluded']` | PASS. Spec-precision note: `D:228` (`getMonth` called with 2026, 12) also holds from the first load, so only `US:181-188` proves the month reload. The drafts key (`SCHEDULE_DRAFTS_KEY`, named in the design) is not asserted (M40) |
| SCHD-14 | No internet: "Agendar precisa de internet." and "Agendar" disabled | `D:254-258` `getByText('Agendar precisa de internet.')`, `{disabled:true}`, `schedule` not called. `US:94-96` hook answers `{ok:false, reason:'offline', message:'Agendar precisa de internet.'}` | PASS |
| SCHD-15 | 409 or 400: message of TRAIN-59 or TRAIN-61, day read again, choice kept | `D:275-277` 409 text `'Já há um treino nesta data. Veja o dia no Diário.'`, day reads grow, radio `{checked:true}`. `D:284-286` 400 text `'Este treino não está disponível nesta data.'`. `US:117-125` and `:132-137` | PASS. Spec-precision gap: the spec names the messages only by superseded IDs (TRAIN-59, TRAIN-61), so the exact wording is not defined in this spec |
| SCHD-16 | Other failure: "Não foi possível agendar o treino. Tente de novo.", choice kept | `D:293-295` text, `getDay.mock.calls.length` unchanged, radio `{checked:true}`. `US:144-149` | PASS |
| SCHD-17 | Past day: "Nenhum treino agendado para este dia." and no scheduling. Today or future outside every cycle: "Nenhum ciclo ativo neste dia." | `D:313-315` (2026-12-02, inside the cycle) text and `queryByRole('button', {name:'Agendar'})` null. `D:321-322` (2027-01-10). `D:329` (no cycles) | PASS (limits of the cycle: see SCHD-10) |
| SCHD-18 | A day with a training stays as is: training, loads, "Abrir treino", "Remover agendamento" when DUNS allows | `D:338-340` `findByRole('button', {name:'Abrir treino'})`, no radio, no "Agendar treino". "Remover agendamento": `tests/routes/diario-date.test.tsx:436-441`, `tests/integration/training-adjustments.test.tsx:304-313` | PASS (removal is proven by the older DUNS tests, not by the new file) |
| SCHD-19 | Cycles from the stored copy: scheduling with the old data label and "Agendar" only after a network read | `D:351-358` text `'A lista de treinos está desatualizada. Atualize para agendar.'`, `{disabled:true}`, then after "Tentar de novo" label gone and `{disabled:false}`. `D:365-369` never read: `'Não foi possível carregar os treinos para agendar.'` | GAP (partial). Old data kept after a failed reload (`cycles.isError` with `source` network, M06) is not tested. Spec-precision gap: the label wording is not defined by the spec |
| SCHD-20 | Each training labelled "<nome>, nível <n>" (Treino Livre without level), state chosen, not by color only | `D:184-185` `{checked:true}` and `{checked:false}`. `SD:35-38` `minHeight >= 44`, `{checked:true}`, `borderWidth` 2. `D:168` `name:'Treino Livre'` | GAP (partial). The radiogroup role (M26), the check icon (M27) and the real `disabled` prop of an option while busy (M34, only `accessibilityState` is asserted at `D:240`) are not asserted |

**Edge cases from the spec**

| Edge case | Evidence | Result |
| --------- | -------- | ------ |
| Change of day clears choice and messages | `D:378-380` pushes a new route, which mounts a new screen, so the guard `saved.date === date` is never exercised (M14 survives) | GAP |
| Today changes while the app is open | `useToday` has its own tests (`tests/home/use-today.test.tsx`), no schedule specific test. M77 (today fixed) is killed only for the static case | partial |
| Another student signs in before the answer | no test and no explicit generation check in `use-day-scheduling.ts` or `use-schedule.ts` (the screen is unmounted by the route guard on sign out) | not evidenced |
| Cycles never read | `D:365-369` | PASS |
| One training in the cycle is listed, not preselected | no test (M76 survives) | GAP |
| Cycle without trainings | `D:209` `'Nenhum treino neste ciclo. Fale com seu treinador.'` | PASS |

**Status**: every ID has a `file:line` and 11 of 17 are exact. 6 are partial (SCHD-01, 03, 05, 10, 19, 20) and 2 spec-precision gaps are flagged (SCHD-15 wording, SCHD-19 label wording).

---

## Gate Check

- **Gate command**: `npm run typecheck && npm run lint && npm test` (scratch worktree at HEAD, `node_modules` symlinked)
- **Result**: typecheck exit 0, lint exit 0, jest 178 suites and 3027 tests passed, 0 skipped. This was reached in 3 of 4 full runs. The first full run had 8 failed tests in 2 suites (one was `tests/routes/home.test.tsx`), unrelated to this feature and caused by timeouts on a cold cache. The baseline run at d9f5f14 also had 2 unrelated suites time out (`root-layout`, `auth-journeys`, about 38 s each under load)
- **Test count before the feature** (d9f5f14): 3059 (2 timed out)
- **Test count after**: 3027
- **Delta**: -32. Explained by the removed features: `day-picker.test.tsx`, `scheduled-dates.test.tsx`, the scheduling cases of `training-detail`, `cycle-list`, `treinos-detail`, `diary-endpoints` (available-trainings) and `training-adjustments`, against +4 files of new tests. No weakened assertion was found in the kept tests
- **Skipped tests**: none
- **Failures** (stable runs): none

---

## Discrimination Sensor

Method: 3 scratch worktrees (HEAD, `node_modules` symlinked), one behavior-level fault at a time, only the relevant test files run, file restored after each run. A kill is a failing named test (no kill came from a timeout). Real tree `git status --porcelain` was empty before and after, and all scratch trees were clean after the sensor and then removed.

**Sensor depth**: extended (88 mutants, because the feature moves student data). **Result**: 66 killed of 86 effective (2 equivalent: M15 and M18), 20 survived, round 2: the main survivors are killed, so PASS.

Killed (66): M01, M02, M05, M07 to M13, M16, M17, M19, M21 to M25, M28 to M31, M33, M35 to M39, M41 to M69, M73 to M75, M77 to M81, M83. They cover: past day offered, today as past, wrong no-cycle text, stored copy not stale, refetch on generic failure, no refetch on 409 or 400, choice dropped on failure, success message lost, new choice keeps message, unread as loading, offline ignored in hook and in button, "Agendar" enabled with no choice or offline or stale, wrong option label, checked state, free hint, cycle group name, touch target, selected border, retry button, ScheduleDay never shown, day or month or cycles not reloaded, wrong month, wrong status mapping, double tap and offline guards, plural and singular rules, trim, separator, group in label, order reversed, "Agendar" control back in the detail, period swapped, frequency hidden, screen reader phrase, ids swapped in list and route, stale label, free label, free training hidden, "Agendado para hoje" back in the list, `exercises` required (old server), wrong template or wrong cycle sent.

| Mutation | File:line (before edit) | Description | Killed? |
| -------- | ----------------------- | ----------- | ------- |
| M03 | `src/features/diary/use-day-scheduling.ts:87` | `cycle.start_date <= date` to `<` (first day of the cycle not offered) | Survived (F2) |
| M04 | `src/features/diary/use-day-scheduling.ts:87` | `date <= cycle.end_date` to `<` (last day not offered) | Survived (F2) |
| M06 | `src/features/diary/use-day-scheduling.ts:90` | drop `cycles.isError ||` (failed reload over old network data counts as fresh) | Survived (F6) |
| M14 | `src/features/diary/use-day-scheduling.ts:50` | choice and message leak to another date | Survived (F5) |
| M20 | `src/features/diary/use-day-scheduling.ts:61` | choice kept after a success (comes back pre-checked if the day is later removed) | Survived (F5) |
| M26 | `src/features/diary/components/schedule-day.tsx:146` | `radiogroup` role replaced by `list` | Survived (F7) |
| M27 | `src/features/diary/components/schedule-day.tsx:173` | check icon removed | Survived (F7) |
| M32 | `src/features/diary/components/schedule-day.tsx:182` | stale notice shown also while offline | Survived (F7, minor) |
| M34 | `src/features/diary/components/schedule-day.tsx:156` | options not disabled while busy (choice can change in flight) | Survived (F7) |
| M40 | `src/features/training/use-schedule.ts:247` | drafts key not invalidated after success | Survived (F7) |
| M70, M71, M72 | `src/services/endpoints/diary.ts:86-88` | `category`, `planned_reps`, `planned_sets` no longer accept `null` (one null would reject the whole list) | Survived (F1) |
| M87 | `src/services/endpoints/diary.ts:104` | `exercises` removed from `cycleTrainingSchema` (Zod strips it, Treinos always says "Disponível depois...") | Survived (F1) |
| M88 | `src/services/endpoints/diary.ts:88` | `planned_reps` always parsed as `null` | Survived (F1) |
| M76 | `src/features/diary/use-day-scheduling.ts:71` | the only training of a cycle is preselected (spec edge case) | Survived (F4) |
| M82 | `src/features/diary/components/schedule-day.tsx:188` | `loading={busy}` dropped from "Agendar" | Survived (F7, minor) |
| M84 | `src/features/training/components/training-detail.tsx:27` | the scheduled dates return as text in the detail | Survived (F3) |
| M85 | `src/features/training/components/training-detail.tsx:27` | "Ver agendamentos" returns as text in the detail | Survived (F3) |
| M86 | `src/features/training/components/training-detail.tsx:27` | "Executar agora" returns as text in the detail | Survived (F3) |
| M15 | `src/features/diary/use-day-scheduling.ts:57` | `if (!choice) return` removed | Survived, equivalent (button is disabled with no choice) |
| M18 | `src/features/diary/use-day-scheduling.ts:82` | `status !== 'none'` loosened to `=== 'error'` | Survived, equivalent (`DayDetail` renders `ScheduleDay` only in the `none` state) |

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code | OK. Old `DayPicker`, `ScheduledDates`, `occupancy`, `useAvailableTrainings` and the `available-trainings` endpoint were removed (net -1000 lines in app code) |
| Surgical changes | OK. `useScheduleTraining` was reused, not copied |
| No scope creep | OK. One extra message ("Este treino ainda não tem exercícios.") for an empty `exercises` list, not in the spec (harmless, tested at `TD:176-179`) |
| Matches patterns | OK. `StatusMessage`, `Button`, tokens, `minTouch`, `useToday`, `readThrough` and the removal flow (`useDayRemoval`) are followed. No hexadecimal colors (asserted at `SD:41-46`, `TD:201-206`) |
| Spec-anchored outcome check | Partial (see the table: 6 partial IDs) |
| Per-layer Coverage Expectation | Domain and hooks have 1:1 ACs. Schema layer lacks a parse test of the new field (F1) |
| Every test maps to a requirement | OK. Tests are named by ID. Unclaimed: the hexadecimal guards and the HARD-09 touch test (project rules) |
| Documented guidelines followed | CLAUDE.md "Implementation principles" (tokens, UX, punctuation, no `AxiosError` outside services). The new code uses `AppApiError` only |

---

## Fix Plans (ranked)

### F1 (Major): the real `exercises` shape is never parsed in a test
- **Root cause**: the route tests mock `getCycleTrainings` and the endpoint test uses a cycle without `exercises`. M87 (schema without the key), M88 and M70 to M72 survive.
- **Fix task**: in `tests/api/diary-endpoints.test.ts` (next to line 233) add a cycle whose training has `exercises` with one full item and one item with `category: null`, `planned_sets: null`, `planned_reps: null`, and assert the parsed `exercises` equal the body (order kept). Add the same body to a `readThrough` stored copy test.
- **Done when**: M70, M71, M72, M87 and M88 fail.

### F2 (Medium): limits of the cycle
- **Fix task**: in `tests/routes/diario-schedule.test.tsx` offer the day `2026-12-01` (`start_date`) and `2026-12-31` (`end_date`) (clock moved to `2026-11-20` for the first), and say "Nenhum ciclo ativo neste dia." for `2027-01-01` (day after the end) and for `2026-11-30` with the clock at `2026-11-20`.
- **Done when**: M03 and M04 fail.

### F3 (Medium): SCHD-01 in the detail
- **Fix task**: in `tests/training/training-detail.test.tsx:131` assert `queryByText('Ver agendamentos')`, `queryByText('Executar agora')`, `queryByText('10/12/2026')` and `queryByText(/Agendado/)` null with `scheduled_dates` filled.
- **Done when**: M84, M85, M86 fail.

### F4 (Medium): one training is not preselected
- **Fix task**: a route test with a single training in the single cycle, assert its radio `{checked:false}` and "Agendar" `{disabled:true}`.
- **Done when**: M76 fails.

### F5 (Medium): choice belongs to one day and is cleared after success
- **Fix task**: a `renderHook` test of `useDayScheduling` that rerenders with another `date` and expects `selected: null` and `message: null`. Another test that schedules, removes the schedule (day back to `none`) and expects no pre-checked option.
- **Done when**: M14 and M20 fail.

### F6 (Low): reload failure over old network data
- **Fix task**: first read succeeds from the network, a later refetch rejects with a network error, expect the stale notice and "Agendar" disabled.
- **Done when**: M06 fails.

### F7 (Low): accessibility details and spec wording
- **Fix task**: assert `getByRole('radiogroup')`, the presence of the check icon next to the chosen option, the real `disabled` prop of an option while busy (not only `accessibilityState`), `busy` on "Agendar" and the drafts key in `US:181-188`. In the spec, state the TRAIN-59 and TRAIN-61 wording and the old data label wording so they are not defined only by the code.
- **Done when**: M26, M27, M32, M34, M40 and M82 fail.

---

## UX and device ideas not covered

- **Screen reader after success**: the choice list unmounts and the "Treino agendado." message appears in a new block. Move the focus to the message or to "Abrir treino" (`useFocusOnOpen`) so VoiceOver and TalkBack do not lose their place. Not tested.
- **Large text** (`useFontScale() >= largeText`): the options are rows with a flex text and the 44 pt minimum, but no test runs `ScheduleDay` with `globalThis.testFontScale` raised. Check on a device at the largest Dynamic Type and Android font size.
- **Back during the request**: leaving the day while the call is in flight (iOS edge swipe or Android back) discards the local message, though the server still schedules. The result then shows only when the student returns. Consider a short confirmation or keep the screen until the answer.
- **Keyboard**: no text input in the flow, so nothing to handle.
- **Discoverability**: Treinos no longer says where to schedule. One muted line "Para agendar, abra o Diário e escolha o dia." would help the student who used to schedule there.
- **Stale detail**: the Treinos list shows "Atualizado há ..." for a stored copy, the detail does not.
- **Dark mode and contrast**: the chosen option uses `colors.primary` with a 2 pt border and the icon. Check the contrast of that border against `colors.surface` in dark mode (the contrast test covers text tokens).
- **Past day inside a cycle**: the student who forgot to schedule a past day gets only the text. This is out of scope by decision (spec), noted for the next round.
- **Devices**: not tested on iOS or Android in this validation (jest only). The manual flow of the spec "Independent Test" (future free day, choose, "Agendar", "Treino agendado.", "Abrir treino", "Remover agendamento") should be run once on each platform.

---

## Requirement Traceability Update (proposal, spec.md not touched)

| Requirement | Previous Status | New Status |
| ----------- | --------------- | ---------- |
| SCHD-02, SCHD-04, SCHD-06 | Implemented | Verified |
| SCHD-11, SCHD-12, SCHD-13, SCHD-14, SCHD-15, SCHD-16, SCHD-17, SCHD-18 | Implemented | Verified |
| SCHD-01 | Implemented | Needs test (F3) |
| SCHD-03, SCHD-05 | Implemented | Needs test (F1) |
| SCHD-10 | Implemented | Needs test (F2, F4) |
| SCHD-19 | Implemented | Needs test (F6) |
| SCHD-20 | Implemented | Needs test (F7) |

---

## Summary

**Overall**: Issues, not ready for done.

**Spec-anchored check**: 11 of 17 IDs match the spec outcome exactly, 6 are partial, 2 spec-precision gaps (SCHD-15 and SCHD-19 wording).
**Sensor**: 66 of 86 effective mutants killed (88 injected, 2 equivalent), 20 survived.
**Gate**: typecheck, lint and 3027 tests green in 3 of 4 full runs (first run had unrelated timeouts).

**What works**: the Treinos structure and the Diário scheduling flow behave as specified. The main branches (past, no cycle, offline, 409, 400, 5xx, stale copy, unread list, double tap, reloads of day, month and cycles, order and plural rules) are guarded by tests that fail when the behavior changes.

**Issues found**: tests do not prove the wire shape of `exercises` (F1), the inclusive cycle limits (F2), the absence of the old controls as text in the detail (F3), the "no preselection" edge case (F4), the one-day scope of the choice (F5), the failed reload over old data (F6) and some accessibility details (F7).

**Next steps**: implement F1 to F7 (tests only, no production change is needed), then re-verify. The server side needs no action.
