# home-dashboard Validation

## Validation: home-dashboard - PASS (2026-12-07: the last HOME-18 test gap is closed, device checks not reported)

**Date**: 2026-12-06
**Spec**: `.specs/features/home-dashboard/spec.md` (HOME-01..19)
**Diff range**: `ece6c9a..9e93d0e` (9 commits: T1-T9, 30 files; code under `src/features/home/`, `src/app/(tabs)/index.tsx`, `tests/home/`, `tests/routes/home.test.tsx`, plus the touched older tests)
**Verifier**: independent sub-agent (author != verifier). The sensor ran in a scratch `git worktree` at `9e93d0e` (node_modules symlinked; removed with `git worktree remove --force` and `git worktree prune`). Real-tree `git status --porcelain` was empty before and after. No stash, no source or test file was modified. A stale worktree of an earlier session (`/tmp/claude-1000/s/231588211186/scratchpad/verifier-wt2`) still appears in `git worktree list`; it is not mine and was left alone.

Verdict in one line: every HOME requirement has a test whose asserted value is the spec-defined outcome, the domain functions and the route behavior are strongly discriminating (30 of 35 behavior mutants killed, the 5 survivors are not in the core rules), and the gates are green. The gaps are: the card of today and the week show "Começar treino" and "N treinos agendados" while `cycle-trainings` is still loading and then flip (spec-precision gap, ranked 1), the "no hard-coded color" scan covers only one file of the feature, the clock-change test only discriminates in a time zone that observes DST, and a few spec-precision items.

---

## Task Completion

| Task | Status | Notes |
| ---- | ------ | ----- |
| T1 week and summary | Done | e83041c |
| T2 today state, next, recent | Done | 7c80cda. tasks.md says "salvo concluído no aparelho" for `done` null; the code (correctly, per HOME-06) never gives `concluded` then. Doc wording is stale |
| T3 useToday | Done | 5e53f6f. Uses `useFocusEffect` instead of `useIsFocused` (lint rule); same behavior |
| T4 useHome | Done | 0c1b500 |
| T5 TodayCard | Done | 7bb8b4c |
| T6 WeekCard | Done | 8bfbd91 |
| T7 RecentList | Done | feb99ce |
| T8 Início screen | Done | 9ad85d4 |
| T9 docs | Done | 9e93d0e |

All 9 tasks have `Status: Done`, one atomic commit each.

---

## Spec-Anchored Acceptance Criteria

Paths are under the repo root. "Prod" is the production `file:line`. PASS = the asserted value equals the spec-defined outcome; PARTIAL = part of the outcome is not asserted; SPEC-GAP = the spec does not define the outcome precisely.

### P1: Saber o que treinar hoje

| ID | Spec-defined outcome | Test `file:line` + assertion | Prod | Result |
| -- | -------------------- | ---------------------------- | ---- | ------ |
| HOME-01 | Pure function returns `scheduled`, `concluded`, `rest` or `unknown` | `tests/home/today.test.ts:39-41` `toEqual({ kind: 'rest' })`; `:50-56` `toEqual({kind:'scheduled', name:'Treino B', resume:false})`; `:66-71` `toEqual({kind:'concluded', name:'Treino B'})`; `:26-31` `{kind:'unknown'}` | `src/features/home/domain/today.ts:35-43` | PASS |
| HOME-02 | "Treino de hoje", name, "Começar treino" (or "Continuar treino" with a device exercise concluded today) opens `training/<today>` | `tests/home/today-card.test.tsx:23-29` header, name, `push` called with `'/training/2026-12-09'`; `:32-38` "Continuar treino" and same route; `tests/routes/home.test.tsx:180-186` `toHavePathname('/training/2026-12-04')` and `params == {date}`; `tests/home/today.test.ts:58-64` `resume: true` | `today-card.tsx:48-52`, `today.ts:42` | PASS |
| HOME-03 | "Treino de hoje concluído", name, "Ver no Diário" opens `diario/<today>`, no execute button | `tests/home/today-card.test.tsx:46-53` header, `queryByRole('button','Começar treino')` null, `push('/diario/2026-12-09')`; `tests/routes/home.test.tsx:211-219` same through the real route and `toHavePathname('/diario/2026-12-04')` | `today-card.tsx:54-60` | PASS |
| HOME-04 | "Hoje é dia de descanso.", with next "Próximo treino: {weekday, d de mês} · {name}" and "Ver treinos" to Treinos; without next only the button | `tests/home/today-card.test.tsx:61-66` exact text "Próximo treino: sexta-feira, 11 de dezembro · Treino A" and `push('/treinos')`; `:72-74` no "Próximo treino"; `tests/routes/home.test.tsx:222-234` text "Próximo treino: sábado, 5 de dezembro · Treino A" and `toHavePathname('/treinos')`; `tests/home/today.test.ts:118-127` earliest future date and its training name | `today-card.tsx:61-70`, `today.ts:46-59` | PASS |
| HOME-05 | Loading indicator; failure without copy shows "Não foi possível carregar o treino de hoje." and "Tentar de novo"; never rest or conclusion | `tests/home/today-card.test.tsx:82-84` `getByLabelText('Carregando treino de hoje')`, `queryByText(/descanso\|concluído\|Próximo treino/)` null, no button; `:91-97` message, retry called once; `tests/home/use-home.test.tsx:120-130` `status == {today:'loading', week:'loading'}`, `todayCard == {kind:'unknown'}`; `:147-155`; `tests/routes/home.test.tsx:338-345`; `tests/home/today.test.ts:26-37` | `use-home.ts:18-22,42`, `today-card.tsx:29-45` | PASS for the month. SPEC-GAP for `cycle-trainings` loading (see gap 1) |
| HOME-06 | Conclusion unknown and a training today: `scheduled`, never concluded; the button leads to the execution | `tests/home/today.test.ts:88-99` `done: null` gives `scheduled` (with and without device conclusion); `tests/home/today-card.test.tsx:105-106` no "concluído", "Começar treino" present; `tests/home/use-home.test.tsx:214-247` `todayCard` scheduled with `cycle-trainings` without `scheduled_dates` and with it failing | `today.ts:40-42` | PASS (the transient state while `cycle-trainings` loads is not pinned: gap 1) |

### P1: Ver a semana

| ID | Spec-defined outcome | Test `file:line` + assertion | Prod | Result |
| -- | -------------------- | ---------------------------- | ---- | ------ |
| HOME-07 | Seven `YYYY-MM-DD` days Sunday to Saturday of the local day; month, year and clock-change crossings | `tests/home/week.test.ts:5` full `toEqual` of the Wednesday week; `:18-19`, `:24-25` Sunday and Saturday; `:29`, `:41` month and year turn; `:53-54` leap day; `:57-63` four clock-change weeks `toEqual(expected)` | `week.ts:18-23` | PARTIAL: the clock-change cases only discriminate in a DST time zone (sensor M26; gap 3) |
| HOME-08 | "Semana", "{done} de {scheduled} treinos", seven markers D S T Q Q S S, states done/scheduled/missed/today/free, per-day label "domingo, 6 de dezembro: treino concluído" | `tests/home/week-card.test.tsx:22-25` header, `getByText('1 de 2 treinos')`, initials `['D','S','T','Q','Q','S','S']`; `:39-45` all five state labels with weekday and date; `:51-56` check and cross shapes (not color alone); `tests/home/week.test.ts:101-104` `states == ['free','done','free','today','free','scheduled','free']`, `scheduledCount 2`, `doneCount 1`; `:110`, `:117-118` missed, done and today states; `tests/routes/home.test.tsx:165-168` labels through the real route | `week-card.tsx:52-96`, `week.ts:44-62` | PASS (pluralization "0 de 1 treino" is outside the literal template: gap 5) |
| HOME-09 | Unknown conclusion: "{n} treinos agendados", markers only agendado/livre | `tests/home/week.test.ts:156-158` `states` without done/missed, `doneCount` null; `tests/home/week-card.test.tsx:60-76` "N treinos agendados" and no concluded or missed marker; `tests/home/use-home.test.tsx:214-225` | `week-card.tsx:28-32` | PASS |
| HOME-10 | Week across two months reads both; one still loading shows loading; failure without copy shows "Não foi possível carregar a semana." and "Tentar de novo" | `tests/home/use-home.test.tsx:157-163` one month asks one read; `:164-178` two months asked and summed; `:179-199` the late month keeps week `loading` and the failed one gives week `error` while today is `ready`; `tests/home/week-card.test.tsx:101-118`; `tests/home/week.test.ts:67-85` `weekMonths`; `tests/routes/home.test.tsx:165-168,338-345` | `use-home.ts:33-43`, `week.ts:25-33` | PASS |
| HOME-11 | "Nenhum treino agendado esta semana." instead of "0 de 0" | `tests/home/week-card.test.tsx:79-90` text present and `queryByText(/0 de 0/)` null, also with unknown conclusion; `tests/home/week.test.ts:167-171` `scheduledCount 0` | `week-card.tsx:28-32` | PASS |

### P2: Retomar o histórico recente

| ID | Spec-defined outcome | Test `file:line` + assertion | Prod | Result |
| -- | -------------------- | ---------------------------- | ---- | ------ |
| HOME-12 | Up to three concluded, newest first, today included, never future, server name or "Treino" | `tests/home/recent.test.ts:28-40` three latest in order with names; `:42-48` limit; `:50-55` today included and future excluded; `:57-64` device-only is "Treino"; `:66-73` month and year turn | `recent.ts:14-33` | PASS |
| HOME-13 | Each item shows weekday and date and the name and opens `diario/<date>`; "Nenhum treino concluído ainda." when empty; hidden when conclusion unknown | `tests/home/recent-list.test.tsx:19-30` items and order, `:32-39` `push('/diario/<date>')`, `:49-54` empty text, `:56-60` renders nothing with `null`; `tests/home/recent.test.ts:20-22` `null` for `done` null; `tests/home/use-home.test.tsx:227-238` recent omitted when `cycle-trainings` fails; `tests/routes/home.test.tsx:189-196` `toHavePathname('/diario/2026-12-02')` | `recent-list.tsx:16-46` | PASS |

### P1: Estado, offline e atualização

| ID | Spec-defined outcome | Test `file:line` + assertion | Prod | Result |
| -- | -------------------- | ---------------------------- | ---- | ------ |
| HOME-14 | From the stored copy: one "Atualizado há {tempo}" with "Tentar de novo", and the `OfflineBanner` while offline | `tests/routes/home.test.tsx:238-258` `findByText('Atualizado há 5 min')`, `getAllByText(...)` length 1, banner `/^Sem conexão\. Seus registros/`, both gone after the reload; `:261-267` fresh data shows neither; `tests/home/use-home.test.tsx:250-271` `stale` is the oldest copy's age | `home-screen.tsx:46-47`, `use-home.ts:71-74` | PASS (`stale` also covers the other month of the week: gap 6) |
| HOME-15 | Pull to refresh reloads today's month, the week end months and `cycle-trainings`; indicator ends on success or failure | `tests/routes/home.test.tsx:271-287` `refreshing` true while pending, false after, months `[11,12]`, `getCycles` called once; `:289-298` false after failure; `tests/home/use-home.test.tsx:274-326` one month, two months, settles when all fail, retry | `use-home.ts:77-81`, `home-screen.tsx:28-35` | PASS |
| HOME-16 | Focus reloads `cycle-trainings` and today's month; foreground or focus on another day recalculates today and the week | `tests/routes/home.test.tsx:303-316` after `router.back()` `getCycles` called twice and `getMonth.calls == [[2026,12]]`; `:318-334` foreground on another day shows `sábado, 5 de dezembro: hoje` and the new card; `tests/home/use-today.test.tsx:45-52,63-74,76-93` foreground, focus, no extra render; `tests/home/use-home.test.tsx:329-349` first focus reloads nothing, return reloads only the two keys | `use-today.ts:13-24`, `use-home.ts:83-95` | PASS |
| HOME-17 | "Sair" at the end through `useSignOut` with the gate; greeting "Olá, {nome}!" on top | `tests/routes/home.test.tsx:160,198-207` greeting and `Alert` title 'Sair da conta?' with the session still `authenticated`; `tests/auth/home-screen.test.tsx:76-89,103-205` greeting, confirmation, unsent-records gate (kept, only `HomePlaceholder` replaced by `HomeScreen`) | `home-screen.tsx:44-58` | PASS |
| HOME-18 | Theme tokens only, pt-BR, 44 pt targets, roles (`button`, `header`), no token/load/password in logs, query keys or route params | Headers: `tests/home/today-card.test.tsx:23,46,61`, `tests/home/week-card.test.tsx:22`, `tests/home/recent-list.test.tsx:22`. 44 pt: `tests/home/recent-list.test.tsx:41-46` `minHeight >= 44`. Route params only the date: `tests/routes/home.test.tsx:180-186`. No literal color: `tests/auth/home-screen.test.tsx:209-216` scans only `home-screen.tsx` | `src/features/home` (grep: no `#hex`, no `rgb(`, no `console.`) | PARTIAL: the color scan covers 1 of 8 files (M29, M33 survive); the `Button` has no minHeight (existing component, never asserted at 44 pt); no test for logs and query keys (code reads clean) |
| HOME-19 | No `exercises/{date}` or `exercise-executions` call from the Início | `tests/home/use-home.test.tsx:353-362` `getDayExercises` and `getExecutions` `not.toHaveBeenCalled()` after mount and refresh; `tests/routes/home.test.tsx:176-177` same through the real route (the tabs-layout warm-up `useTrainingSync` is mocked there, as the spec leaves it to the layout) | `use-home.ts` (no import of those endpoints) | PASS (sensor M11 killed) |

**Status**: 17 PASS, 2 PARTIAL (HOME-07 evidence depends on the time zone, HOME-18 color scan and 44 pt coverage), 0 with no evidence. Spec-precision gaps: HOME-05/06 (loading of `cycle-trainings`), HOME-08/09 (plural forms, done-day-counts-as-scheduled), HOME-14 (which reads feed `stale`).

### Edge cases

- [x] Open overnight: `tests/routes/home.test.tsx:318-334`, `tests/home/use-today.test.tsx:45-74`. Midnight reached while the app stays foreground and focused is not re-read (no timer, as specified).
- [x] Device-only completion with proof of server data: `done` includes the device set (`tests/home/today.test.ts:58-64`, `:66-71`). With `done` null a device exercise gives "Continuar treino", never "concluído" (`:88-99`): consistent with HOME-06 and with DIARY-13.
- [x] `cycle-trainings` failed, calendar loaded: `tests/home/use-home.test.tsx:227-238`.
- [x] No active cycle and no training today: rest without next: `tests/home/today-card.test.tsx:69-74`, `tests/home/today.test.ts:107-111`.
- [x] Two entries on the same day count one: `tests/home/week.test.ts:161-165`; the repeated date keeps the first name: `tests/home/today.test.ts:136-145`.
- [x] Dates outside the requested month ignored: `tests/home/use-home.test.tsx:201-211`.
- [x] Week crossing months, today in the second month: `tests/routes/home.test.tsx:165-168` (Friday 12/04, week 11/29-12/05) and sensor M16.

---

## Judgment of the worker's reported deviations

| # | Deviation | Verdict |
| - | --------- | ------- |
| 1 | `useToday` uses `useFocusEffect` (lint rule) | Accepted. The callback returns `undefined`, so no cleanup; behavior equals `useIsFocused`; covered by `tests/home/use-today.test.tsx:63-74`. |
| 2 | Device-only completion sets `resume`, never `concluded`, when `done` is null | Accepted and correct against the spec (HOME-06, DIARY-13: `doneDates` returns `null` without `scheduled_dates`, even with device dates). tasks.md T2 wording ("salvo concluído no aparelho") is stale; fix the doc, not the code. |
| 3 | `todayState` returns `concluded` whenever `done` has today, name falls back to "Treino" | Accepted (HOME-03 is defined by `useDoneDates`, not by the calendar). Pinned at `tests/home/today.test.ts:73-78`. |
| 4 | In `weekSummary` a done day counts as scheduled | Accepted; keeps `done <= scheduled`. Pinned at `tests/home/week.test.ts:127-133`; sensor M5 killed. Spec-precision gap (the spec does not say). |
| 5 | Plural forms "0 de 1 treino", "1 treino agendado" | Accepted as correct Portuguese; the spec template is literal "treinos". Pinned at `tests/home/week-card.test.tsx:71-76,94-99`. Spec-precision gap, low. |
| 6 | `stale` covers the week months plus `cycle-trainings` | Accepted (conservative: never hides an old copy), but the spec names only today's month and `cycle-trainings`. Low. |
| 7 | Month reads keep only in-month days | Required by the spec edge case; sensor M19 killed. |
| 8 | "Sair" uses the `destructive` button variant | Accepted: the secondary outlined style keeps it from competing with "Começar treino". The old placeholder used the primary variant and the spec is silent. Tests locate it by role and name, so they still hold. Low. |
| 9 | The card of today reads only today's month, so a concluded day can show "Começar treino" while `cycle-trainings` loads and then flips | Not a literal violation of HOME-03 or HOME-06 (HOME-06 explicitly sends "conclusion unknown" to `scheduled`, the card never says "concluído" without proof, and the button opens the execution, which shows what was done). It is a real spec-precision gap and a UX defect: HOME-05 defines loading only for the month, so the spec never asked for a loading state while the conclusion source loads, yet the screen asserts "not started" (CTA "Começar treino") and, in the week, "N treinos agendados" for a state that is only "not known yet". Reproduced in scratch: month ready, `cycle-trainings` pending gives `status {today:'ready', week:'ready'}`, `todayCard {kind:'scheduled', resume:false}`, `week` scheduled 3, done null. Ranked gap 1. |

---

## Discrimination Sensor

Depth: P1 UI feature with state-integrity rules (never "concluído" without proof); 35 behavior mutants, each run against `tests/home`, `tests/routes/home.test.tsx` and `tests/auth/home-screen.test.tsx` in the scratch worktree (119 tests, about 4 s per run), restored with `git checkout -- .` after each. Default time zone of the environment is America/Belem (no DST).

| # | File | Mutation | Result |
| - | ---- | -------- | ------ |
| M1 | `domain/week.ts:20` | Week starts Monday | Killed (22 tests) |
| M2 | `domain/week.ts:20` | Weekday from a UTC parse (`new Date(today)`) | Killed (22) |
| M3 | `domain/week.ts:32` | `weekMonths` returns only the first month | Killed (15) |
| M4 | `domain/week.ts:56` | `missed` only for future days (`date > today`) | Killed (9) |
| M5 | `domain/week.ts:59` | A done day not counted as scheduled | Killed (1, `week.test.ts:127`) |
| M6 | `domain/recent.ts:4` | Limit 3 to 4 | Killed (1) |
| M7 | `domain/recent.ts:29` | Future dates allowed in recent | Killed (1) |
| M8 | `domain/today.ts:42` | `resume` always false | Killed (2) |
| M9 | `domain/today.ts:54` | Next workout includes today (`>=`) | Killed (4) |
| M10 | `use-home.ts:78` | Refresh does not await the reads | Killed (1, `home.test.tsx:271`) |
| M11 | `use-home.ts` | HOME-19 breach: `getDayExercises(today)` called from the hook | Killed (2) |
| M12 | `domain/today.ts:40` | `done` null asserts `concluded` | Killed (4) |
| M13a | `today-card.tsx:51` | "Começar treino" goes to `diario/<today>` | Killed (3) |
| M13b | `recent-list.tsx:35` | Recent item goes to `training/<date>` | Killed (3) |
| M13c | `today-card.tsx:69` | "Ver treinos" goes to `/` | Killed (2) |
| M14a | `home-screen.tsx:47` | "Atualizado há" label never shown | Killed (1) |
| M14b | `home-screen.tsx:46` | `OfflineBanner` removed | Killed (1) |
| M15 | `use-home.ts:86-89` | Focus invalidation also on the first focus (mount guard removed) | **Survived**: benign. On mount the queries are already fetching with no data, so TanStack reuses the in-flight fetch (counts stay 2 months and 1 cycles read, verified by a probe). Only a pre-seeded cache would show a difference; the "first focus reloads nothing" test (`use-home.test.tsx:329`) never seeds one |
| M16 | `use-home.ts:41` | Today's read is always the first month | Killed (2) |
| M17 | `use-today.ts:19` | Foreground change ignored | Killed (2) |
| M18 | `use-home.ts:74` | `stale` is the newest copy, not the oldest | Killed (1) |
| M19 | `use-home.ts:49` | Month-prefix filter removed | Killed (1) |
| M20 | `use-home.ts:78` | Refresh skips `cycle-trainings` | Killed (4) |
| M21 | `domain/recent.ts:19` | `done` null gives `[]` instead of `null` | Killed (3) |
| M22 | `use-home.ts:91` | Focus invalidates the wrong month | Killed (2) |
| M23 | `domain/week.ts:58` | `doneCount` 0 instead of null when unknown | Killed (5) |
| M24 | `today-card.tsx:39` | Drop the `status === 'loading'` operand | **Survived**: equivalent. `todayState` already returns `unknown` whenever `status !== 'ready'`, so the operand is redundant |
| M25 | `home-screen.tsx:51` | "Sair" removed | Killed (9) |
| M26 | `domain/week.ts:19-22` | Days by 24 h millisecond arithmetic (not calendar arithmetic) | **Survived** in the default TZ and in UTC. Probe: killed under `TZ=America/New_York` and `Europe/London`, survives under Belem, UTC and Sydney. The clock-change test (`week.test.ts:57-63`) only bites in a DST zone |
| M27 | `domain/recent.ts:30` | Recent ascending | Killed (5) |
| M28 | `domain/today.ts:42` | `resume` from server `done` instead of the device | Killed (2) |
| M29 | `week-card.tsx:57` | Hard-coded `'#00aa00'` as marker color | **Survived**: the literal-color scan reads only `home-screen.tsx` |
| M31 | `recent-list.tsx:48` | Touch target 44 to 40 | Killed (1) |
| M32 | `week-card.tsx:102` | "Semana" loses `accessibilityRole="header"` | Killed (1) |
| M33 | `today-card.tsx:43` | Hard-coded `"#ff0000"` indicator color | **Survived** (same cause as M29) |

(There is no M30: numbering kept from the driver.) **Result**: 30/35 killed. Survivors: M24 equivalent, M15 benign, M26 weak evidence (time-zone dependent), M29 and M33 weak evidence (color scan). Core rules (week math, today state, conclusion proof, routes, offline label, refresh, focus, HOME-19) are 100% killed.

Isolation: `git status --porcelain` in the real tree was empty before the sensor and after `git worktree remove --force` and `git worktree prune`.

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code | Yes: pure domain functions plus one composing hook; reuses `useDoneDates`, `useCalendarMonth`, `useCycleTrainings`, `StaleLabel`, `OfflineBanner`, `useSignOut`, `longDate`, `addDaysIso`, `Button` |
| Surgical changes | Yes; the placeholder is removed and its tests moved with a mock of `useHome`; `NeutralRoot` added to `tests/support/render-routes.tsx` (needed: the Início now needs a QueryClient) |
| No scope creep | Yes (no new endpoint, no stored key) |
| Matches patterns | Yes (hooks over TanStack Query, `networkMode: 'always'` through the existing hooks, theme tokens, AppApiError never seen) |
| Spec-anchored outcome check | Yes, see the table; 2 PARTIAL as listed |
| Per-layer coverage (domain 1:1, hooks per branch, components text/a11y/interaction, route happy+edge+error) | Met |
| Every test maps to a spec AC or edge case | Yes (`tests/home/use-today.test.tsx:95-102` unmount cleanup is hygiene, not a requirement) |
| Documented guidelines | `CLAUDE.md` (tokens only, gate before done), tasks.md Test Coverage Matrix |

### Test integrity (edits to older tests, `git diff ece6c9a..9e93d0e`)

- `tests/auth/home-placeholder.test.tsx` renamed to `tests/auth/home-screen.test.tsx`: every case kept (greeting, three confirmation outcomes, two gate cases, theme scan); only `HomePlaceholder` became `HomeScreen`, `useHome` is mocked, and the literal-color scan now reads `home-screen.tsx`. Not weakened.
- `tests/routes/root-layout.test.tsx:124-127`: the exact list of calls before `/me` answers (`toEqual([GET /me])`) became a filter on `/auth/` calls. Slightly weaker: other calls (the Início reads) are no longer forbidden. Low; suggest asserting that any extra call is a `GET` of `diary/calendar/month` or `diary/calendar/cycle-trainings`.
- `tests/integration/auth-journeys.test.tsx:241`: `getAll()).toHaveLength(1)` became `getQueryData(...)` equals the seeded value. Equivalent purpose (the seeded query exists before sign-out). Not a regression.
- `tests/integration/auth-hygiene.test.ts:393`: file-count floor in `features/auth` lowered from 8 to 7 because the placeholder moved out; proportional.
- `tests/routes/diario-tab.test.tsx` and `tests/support/render-routes.tsx`: `Slot` became `NeutralRoot` (adds the QueryClient). Not weakened.
- No test was deleted.

---

## Gate Check

- **Gate command**: `npm run typecheck && npm run lint && npm test` (Full, from tasks.md)
- **Result**: `tsc --noEmit` exit 0; `expo lint` exit 0; jest 121 suites, 1992 tests passed, 0 failed, 0 skipped
- **Test count before the feature** (`ece6c9a`): 112 suites, 1883 tests
- **Test count after** (`9e93d0e`): 121 suites, 1992 tests
- **Delta**: +9 suites, +109 tests
- **Time zones**: the 119 Início tests also pass under `TZ=UTC`, `Pacific/Auckland` and `America/Los_Angeles`; `weekDays` was probed in `America/New_York`, `Europe/London`, `Australia/Sydney`, `America/Sao_Paulo` and `Pacific/Auckland` around DST dates and returns seven distinct consecutive days Sunday to Saturday that contain today.

---

## Fix Plans (ranked)

### Fix 1 (Major, spec-precision and UX): do not show a state of the day while the conclusion source is loading

- **Root cause**: `blockStatus` (`src/features/home/use-home.ts:18-22,42-43`) looks only at the month reads. While `cycles.data` is undefined and the query is pending, `useDoneDates` returns `null` ("unknown"), so the card says `scheduled` ("Começar treino") and the week says "N treinos agendados", then both flip when `cycle-trainings` arrives (a concluded day changes from "Começar treino" to "Treino de hoje concluído"). Unknown because loading is treated like unknown because absent or failed.
- **Fix task**: in `useHome`, treat `cycles.isPending` (no data and no error yet) as `loading` for both blocks: `const pending = cycles.isPending; todayStatus = pending ? 'loading' : blockStatus([todayRead]); weekStatus = pending ? 'loading' : blockStatus(weekReads)` (a failed `cycle-trainings` keeps the calendar-only `scheduled` of the edge case). Add to the spec: "WHILE `cycle-trainings` has not answered THEN the card and the week show the loading indicator" (new AC or extend HOME-05 and HOME-10).
- **Verify**: `tests/home/use-home.test.tsx`: month resolved, `getCycles` pending gives `status {today:'loading', week:'loading'}` and `todayCard.kind === 'unknown'`; then resolving with `has_executions: true` for today goes straight to `concluded` (assert that no render in between has `kind: 'scheduled'`); `getCycles` rejected still gives `scheduled`. Route test: `getCycles` held pending, `queryByRole('button', {name: 'Começar treino'})` null, then release and find "Treino de hoje concluído".
- **Priority**: Major (not a blocker: the screen never claims "concluído" without proof).

### Fix 2 (Minor, weak evidence): the "no literal color" scan covers one file of eight

- **Root cause**: `tests/auth/home-screen.test.tsx:209-216` reads only `home-screen.tsx` (M29, M33 survive).
- **Fix task**: move the check to `tests/home/theme.test.ts` and scan every file under `src/features/home` (`fs.readdirSync` recursive) for `/#[0-9a-fA-F]{3,8}/` and `/rgba?\(/`, expecting `useTheme` in each component.
- **Verify**: re-run M29 and M33; both must fail.
- **Priority**: Minor.

### Fix 3 (Minor, weak evidence): the clock-change cases do not discriminate in a no-DST time zone

- **Root cause**: `tests/home/week.test.ts:57-63` runs in the host zone (Belem or UTC has no DST); M26 survives.
- **Fix task**: add to `jest.config.js` a `globalSetup` that sets `process.env.TZ = 'America/New_York'` (or a `tests/setup-tz.js` before Node starts the worker), or add an `npm test` project run with `TZ=America/New_York` for `tests/home/week.test.ts`; keep the existing 4 cases (March 8 and November 1 are the US dates).
- **Verify**: M26 must be killed in the default run.
- **Priority**: Minor (the implementation is correct: calendar arithmetic via `addDaysIso`).

### Fix 4 (Low): first-focus test does not seed a cache

- Pre-seed `diaryKeys.calendar` and `trainingKeys.cycleTrainings` in `tests/home/use-home.test.tsx:329` so M15 (mount invalidating) changes the call counts. Priority Low (benign behavior).

### Fix 5 (Low): spec and doc precision

- HOME-08/09: state that plural forms follow the count ("1 treino agendado", "0 de 1 treino") and that a concluded day counts as scheduled; HOME-14: say that `stale` includes the week months; tasks.md T2: replace "salvo concluído no aparelho" by "o aparelho só dá `resume`"; tests that guard `Button` height (HOME-18 44 pt) or accept that the existing `Button` is the reference (12 + 12 padding plus one line of 16 pt text is about 43 to 45 pt; add `minHeight: 44` to `Button` in a separate change if confirmed on a device); `root-layout.test.tsx:124` filter could name the allowed diary calls.

---

## Requirement Traceability Update

| Requirement | Previous Status | New Status |
| ----------- | --------------- | ---------- |
| HOME-01..04, HOME-09..17, HOME-19 | Implementing | Verified |
| HOME-05, HOME-06 | Implementing | Verified (month); gap 1 open for the `cycle-trainings` loading state |
| HOME-07 | Implementing | Verified (implementation probed in 5 zones); evidence gap 3 open |
| HOME-08 | Implementing | Verified |
| HOME-18 | Implementing | Verified with gap 2 (color scan) open |

(The spec table was not edited by the Verifier; this table is the recommendation.)

---

## Summary

**Overall**: Ready with issues (PASS-WITH-GAPS)

**Spec-anchored check**: 19/19 ACs cite evidence; 17 pinned to the spec outcome, 2 PARTIAL (HOME-07 time zone, HOME-18 color scan and 44 pt); 4 spec-precision gaps flagged
**Sensor**: 30/35 killed (survivors: M24 equivalent, M15 benign, M26, M29, M33 weak evidence)
**Gate**: 121 suites, 1992 tests passed, typecheck and lint clean; +109 tests over the base

**What works**: week math (Sunday to Saturday, month and year turns, calendar arithmetic), proof-based concluded/scheduled/rest/unknown states, never "concluído" without `done`, device-only completion as "Continuar treino", stored-copy label and offline banner, pull to refresh that always settles, focus reload of exactly two reads, clock follow on foreground and focus, HOME-19 (no workout reads), routes to `training/<date>`, `diario/<date>` and `/treinos`, sign-out gate kept.

**Issues found**: gap 1 (flip while `cycle-trainings` loads), gaps 2 and 3 (evidence), gaps 4 and 5 (low).

**Next steps**: implement Fix 1 with its tests (and the spec line), then Fix 2 and 3, then re-verify; manual check on a device for the items in STATE.md (offline label, pull to refresh, day turn, dark theme).

## Re-verificação das lacunas

- G1 (Major): `useHome` mantém hoje e semana em `loading` enquanto `cycle-trainings` está pendente; com falha, segue `scheduled` sem afirmar conclusão (HOME-05, HOME-06). Teste de hook e de rota (a rota sem a correção falha).
- G2: varredura de cor literal cobre todo `src/features/home`.
- G3: `tests/setup-env.js` fixa `TZ=America/New_York` (com horário de verão); `tests/home/tz.test.ts` garante a premissa.
- G5: spec ajustada (singular, escopo de `stale`, HOME-05) e o filtro de `root-layout.test.tsx` nomeia as leituras permitidas.
- G4 (baixa) e o alvo de 44 pt do `Button` (~43-45 pt) ficam registrados sem mudança; o `Button` é de outra feature.
Gate: 122 suítes, 1996 testes, typecheck e lint limpos.

---

## Independent re-verification (2026-12-07)

**Verifier**: independent sub-agent (author != verifier), scoped to the open gaps. HEAD `be1395b`. Gate on the real tree: typecheck 0, lint 0, 149 suites and 2545 tests passed, none skipped. Mutants ran in a disposable `git worktree`, removed afterwards. No code or test was changed. This also covers the fix author's section above, which had not been checked independently.

| Open item | Mutant or evidence | Status |
| --------- | ------------------ | ------ |
| Gap 1 (state shown while `cycle-trainings` loads) | `cyclesPending = false`: killed (`tests/home/use-home.test.tsx`, HOME-05) | Closed |
| Gap 2 (color scan) | M29 and M33: killed (`tests/home` theme scan) | Closed |
| Gap 3 (time zone) | M26 (24 h arithmetic): killed. `tests/home/tz.test.ts` pins a zone with daylight saving | Closed |
| Gap 4 (M15, mount invalidates) | killed (`use-home.test.tsx`, "the mount with data already cached") | Closed |
| Gap 5 (spec and docs wording, `root-layout` filter) | `spec.md` HOME-05, 08, 14, `tests/routes/root-layout.test.tsx:133` | Closed |
| HOME-18, 44 pt `Button` | `d6fc9be` adds `minHeight: 44`, mutant to 40 killed (`tests/ui/button.test.tsx`) | Closed |
| HOME-18, no token, load or password in logs or query keys | no `console.` call in `src/features/home`, but a `console.log` of the cycles data survives 148 tests | **Open** (test only) |
| M24 | redundant operand | Equivalent |

**Spec precision (low)**: the week block also stays loading while `cycle-trainings` is pending (pinned by the test), but HOME-10 only names the two months.

**Fix task**: spy on every `console` method during mount and refresh of the Início and assert the query keys hold only year, month and the cycles key.

**Sensor**: 7 mutants, 6 killed, 1 survived.

**Not reported on a device**: offline label, pull to refresh, day turn, dark theme, screen reader.

**Traceability**: HOME-01 to HOME-19 set to `Verified` in `spec.md` (HOME-18 with the note above).

---

## Final round (2026-12-07)

**Verifier**: the same independent sub-agent (author != verifier), scoped to what remained. HEAD `09357c0`. Gate on the real tree: typecheck 0, lint 0, 149 suites and 2557 tests passed. Mutants ran in a disposable `git worktree`, removed afterwards.

| Item | Evidence | Status |
| ---- | -------- | ------ |
| HOME-10 spec precision | `spec.md` HOME-10 now names `cycle-trainings` | Closed |
| HOME-18, unconditional `console.log` in `use-home.ts` | killed by `tests/home/use-home.test.tsx` "HOME-18: nothing about the workouts in logs or query keys" | Closed |
| HOME-18, log or key built from the workout data | **not reliably caught**. A query key holding the cycles data survived 5 of 5 runs of the whole file, and a `console.log` guarded by `if (cyclesData)` survived 2 of 5. The same key mutant is killed when the test runs alone | **Open** |

**Cause**: the test asserts right after `idle()` (no query fetching), which can be before the hook re-renders with the data.

**Fix task** (test only): wait for the data to reach the hook before asserting, for example `await waitFor(() => expect(result.current.next).not.toBeNull())`. Probed in the scratch worktree: with that line both mutants were killed 5 of 5 times and the correct code passed 3 of 3. The product code is correct.

**Also open, with the owner**: device checks (offline label, pull to refresh, day turn, dark theme, screen reader).

---

## HOME-18 closure (2026-12-07)

**Verifier**: the same independent sub-agent (author != verifier). HEAD `b3b6875`. Gate on the real tree: typecheck 0, lint 0, 149 suites and 2557 tests passed. Mutants ran in a disposable `git worktree`, removed afterwards.

`b3b6875` makes the test wait for the data before asserting (`tests/home/use-home.test.tsx`, "HOME-18: nothing about the workouts in logs or query keys").

| Mutant in `use-home.ts` | Whole file | Home test set |
| ----------------------- | ---------- | ------------- |
| Query key holding the cycles data | killed 5 of 5 | killed 5 of 5 |
| `console.log` guarded by `if (cyclesData)` | killed 5 of 5 | killed 5 of 5 |

The correct code passed 10 of 10 runs of the file. No non-equivalent mutant is left alive (M24 stays equivalent).

**Not reported on a device**: offline label, pull to refresh, day turn, dark theme, screen reader.
