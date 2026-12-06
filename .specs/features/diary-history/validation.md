# diary-history Validation

## Validation: diary-history - PASS-WITH-GAPS (39/39 requirements cite evidence; 36 pinned to the exact spec outcome, 3 partial; 19/20 mutants killed)

**Date**: 2026-12-05
**Spec**: `.specs/features/diary-history/spec.md` (DIARY-01..39)
**Diff range**: `ca0f732^..5c50885` (32 commits: spec, design/tasks, T1-T30; 58 files, +6118/-9). Only app repo; the feature does not touch the backend.
**Verifier**: independent sub-agent (author != verifier). Sensor ran in scratch `git worktree`s (removed, `git worktree prune` run). Real tree `git status --porcelain` empty before and after. No code or test was modified.

Verdict in one line: every AC has a test whose asserted value matches the spec outcome or is close to it, the data rules (suggested `weight` never registered, fallback only on network/5xx, per-user copies, limit of 3, `scheduled_dates` absent) are discriminating, and the gates are green. The gaps are small: one spec edge case is not implemented ("unknown `actual_weight` format has no variation"), heart-rate rounding is not pinned, "Treino agendado" never appears as text or label, and a scheduling-dependent Jest worker warning appeared with this feature.

---

## Task Completion

tasks.md: T1-T30, all `**Status**: Done`, one commit each (`git log --oneline ca0f732^..HEAD`). Branch `main`, tree clean at start, no stash.

---

## Spec-Anchored Acceptance Criteria

Test paths are under `tests/`. PASS = assertion equals the spec outcome; PARTIAL = part of the outcome is not asserted; SPEC-GAP = spec is imprecise, the test fixes the implementation's choice.

### P1: Calendário do mês

| ID | Spec-defined outcome | Test `file:line` + assertion | Result |
| -- | -------------------- | ---------------------------- | ------ |
| DIARY-01 | GET month with local year/month; Sun-Sat weeks, all days | `routes/diario-index.test.tsx:129` `getMonth toHaveBeenCalledWith(2026, 12)`; `diary/calendar.test.ts:6-35` exact week arrays with null padding (Dec 2026 starts Tue; 28/29/31-day months); `diary/month-grid.test.tsx:14-34` header Dom..Sáb, 31/28/29 cells; `api/diary-calendar-endpoints.test.ts:46` params, no `google_id`; `routes/diario-tab.test.tsx:40-58` | PASS |
| DIARY-02 | "Dezembro de 2026", "Mês anterior", "Próximo mês" | `diary/calendar.test.ts:38-58`; `diary/month-header.test.tsx:12-18`; `routes/diario-index.test.tsx:127,133-134` | PASS |
| DIARY-03 | disabled at 24 before / 12 after | `diary/calendar.test.ts:75-87` (25th blocked, 24th free; 13th/12th); `diary/month-header.test.tsx:33-63` | PASS |
| DIARY-04 | only the last chosen month is shown | `routes/diario-index.test.tsx:161-179` late November answer after choosing October: `getByText('Outubro de 2026')`, `queryByText('Treinos agendados: 3') toBeNull`; `diary/use-diary-queries.test.tsx:189` | PASS |
| DIARY-05 | dot "Treino agendado" + training name in label | `diary/day-cell.test.tsx:24-29` `getByTestId('day-dot')`; `:60-63` label `${LONG}, Treino A` | PARTIAL: the text "Treino agendado" appears nowhere (no label on the dot, not in the cell label); SPEC-GAP on whether it is required |
| DIARY-06 | check icon + label "Treino concluído" | `diary/day-cell.test.tsx:31-35,52-58`; `routes/diario-index.test.tsx:239-245`; `diary/done-dates.test.ts:25`; `diary/use-done-dates.test.tsx:82-107` | PASS |
| DIARY-07 | Z0..Z5, S/FC, nothing otherwise | `diary/zones.test.ts:7-25` (`toEqual({label:'Z3',token:'zone3'})`, `'Zona 6'`, `'zona 3'`, `'Zona 3 '` -> null); `diary/zone-chip.test.tsx:10-28`; `diary/day-cell.test.tsx:37-49` | PASS |
| DIARY-08 | chip colored only by tokens; `zone_color` unused | `diary/zone-chip.test.tsx:31-45` border `palette.light.zone3`; `api/diary-calendar-endpoints.test.ts:68` `zone_color` dropped; `ui/theme.test.ts:5-18`; `diary/zones.test.ts:27` no hex | PASS |
| DIARY-09 | today highlighted; label with long date, training, concluído, zone | `diary/day-cell.test.tsx:52-80` exact label `..., Treino A, Treino concluído, Zona 3`, border `primary`, `selected: true`; `diary/month-grid.test.tsx:76`; `routes/diario-index.test.tsx:135` | PASS |
| DIARY-10 | "Treinos agendados: N", "Atividades: M"; never logged/rate | `diary/month-summary.test.tsx:6-32` (777 and 0.8123 absent); `routes/diario-index.test.tsx:128,130` | PASS (missing field shows 0, missing `summary` shows nothing: SPEC-GAP, see decisions) |
| DIARY-11 | route `diario/<YYYY-MM-DD>`, date only param | `routes/diario-index.test.tsx:183-189` pathname and params `toEqual({date:'2026-12-02'})`; `diary/day-cell.test.tsx:84` | PASS |
| DIARY-12 | server/network failure, no copy: message + "Tentar de novo" in place of grid, header and buttons kept | `routes/diario-index.test.tsx:193-223` (exact text, `queryByText('Dom') toBeNull`, buttons present; retry and month change work); `integration/diary-offline.test.tsx:279-302` (network, never-opened month) | PASS (route test uses 400; network covered by the journey) |
| DIARY-13 | cycle-trainings failed or no `scheduled_dates`: no checks, no error, dot/chip/summary kept | `routes/diario-index.test.tsx:247-268` `checks() toHaveLength(0)`, `queryByRole('alert') toBeNull`, dots 2, `Z3`; `diary/done-dates.test.ts:45-66`; `diary/use-done-dates.test.tsx:110-128` | PASS |

### P1: Detalhe do dia

| ID | Spec-defined outcome | Test `file:line` + assertion | Result |
| -- | -------------------- | ---------------------------- | ------ |
| DIARY-14 | "Data inválida." and no API call | `routes/diario-date.test.tsx:113-120` (`2026-13-45`, `abc`, `2026-02-30`; `getDay`, `getExec`, `getMonth` not called); `diary/use-day-detail.test.tsx:116` | PASS |
| DIARY-15 | both GETs with schedule_id; long date, training_type, exercises by `order` | `routes/diario-date.test.tsx:124-136` long date, `getExec toHaveBeenCalledWith(10)`, order `['Supino','Remada']`; `diary/use-day-detail.test.tsx:127-147`; `api/diary-calendar-endpoints.test.ts:127` | PASS |
| DIARY-16 | "Carga registrada: <w>", "<n> séries", "" -> "Peso corporal" | `diary/exercise-load-row.test.tsx:9-29`; `diary/loads.test.ts:47-55`; `routes/diario-date.test.tsx:128` | PASS |
| DIARY-17 | "Sem carga registrada" | `diary/exercise-load-row.test.tsx:44-49`; `routes/diario-date.test.tsx:130` | PASS |
| DIARY-18 | suggested `weight` never shown as registered | `diary/use-day-detail.test.tsx:150-159` (weight filled, no execution -> `none`); `routes/diario-date.test.tsx:132-133` `88kg`/`77kg` absent; `diary/use-progression.test.tsx:190`; `diary/exercise-load-row.test.tsx:59` | PASS |
| DIARY-19 | unconfirmed concluded draft: draft load + "Pendente de envio" | `diary/use-day-detail.test.tsx:162-219` (pending, confirmed not pending, never concluded, newer conclusion, bodyweight, malformed, other user, server wins); `diary/exercise-load-row.test.tsx:33-40` | PASS |
| DIARY-20 | 404/empty/invalid: "Nenhum treino agendado para este dia.", no "Abrir treino" | `diary/use-day-detail.test.tsx:223-245`; `routes/diario-date.test.tsx:148-155`; `diary/day-detail.test.tsx:78` | PASS |
| DIARY-21 | "FC média X bpm · máxima Y bpm", zone, "<kcal> kcal" rounded | `diary/heart-rate-block.test.tsx:11-42` (`419.6` -> `'420 kcal'`, null value omitted, no "null"/"NaN"); `routes/diario-date.test.tsx:134-135` | PASS (FC rounding not pinned: mutant M16 survived; spec does not ask for it) |
| DIARY-22 | "Atividade registrada sem frequência cardíaca" + kcal | `diary/heart-rate-block.test.tsx:46-60` | PASS (what counts as "atividade" is not defined: SPEC-GAP) |
| DIARY-23 | "Abrir treino" -> `training/<date>`, past dates too | `routes/diario-date.test.tsx:139-146` pathname `/training/2025-01-05`, params `{date}`; `diary/day-detail.test.tsx:68` | PASS |
| DIARY-24 | loads failed: exercises, message, "Tentar de novo", never "Sem carga registrada" | `routes/diario-date.test.tsx:159-171` (retry then loads appear); `diary/use-day-detail.test.tsx:248-268`; `diary/day-detail.test.tsx:98` | PASS |
| DIARY-25 | day failure, no copy: "Não foi possível carregar o dia. Tente de novo." + retry | `routes/diario-date.test.tsx:173-180`; `diary/use-day-detail.test.tsx:271-280`; `diary/day-detail.test.tsx:121` | PASS |
| DIARY-26 | no token/password/load in route, key, log, error | `routes/diario-date.test.tsx:210-217` keys without `a.b.c`/loads, pathname date only; `diary/use-diary-queries.test.tsx:226`; no `console.` in `src/features/diary` or `src/app/(tabs)/diario` (grep) | PARTIAL: logs and error messages checked by inspection only |

### P2: Progressão por ciclo

| ID | Spec-defined outcome | Test `file:line` + assertion | Result |
| -- | -------------------- | ---------------------------- | ------ |
| DIARY-27 | "Calendário" / "Progressão" toggle | `routes/diario-index.test.tsx:290-306` (tabs, `selected`, month kept) | PASS |
| DIARY-28 | cycle name, `dd/mm/aaaa a dd/mm/aaaa`, "<nome> — C de A concluídos" | `diary/progression-list.test.tsx:72-86` (`'Treino A — 2 de 3 concluídos'`, device date -> 3 de 3); `diary/done-dates.test.ts:77-91`; `routes/diario-index.test.tsx:297-299` | PASS |
| DIARY-29 | no `scheduled_dates`: "Disponível depois da atualização do servidor." | `diary/progression-list.test.tsx:89-96` | PASS |
| DIARY-30 | "Nenhum ciclo ativo."; "Nenhuma carga registrada neste ciclo ainda." | `diary/progression-list.test.tsx:98-111` (per training, nothing loaded) | PASS (spec says "o ciclo", impl is per training: SPEC-GAP) |
| DIARY-31 | load only concluded dates, at most 3 at a time; per exercise oldest first "dd/mm — w" | `diary/use-progression.test.tsx:93-126` (`peak toBe(3)` with 8 dates); `diary/concurrency.test.ts:6`; `diary/progression-list.test.tsx:114-121` `toHaveBeenCalledWith(['2026-12-02','2026-12-09'])`; `diary/session-load-list.test.tsx:28-44` | PASS |
| DIARY-32 | "+2,5 kg", "−5 kg", "igual", comma; no number: "Peso corporal", no variation | `diary/loads.test.ts:3-43` (U+2212 code point, `0.1->0.3` = `+0,2 kg`); `diary/use-progression.test.tsx:130-177`; `diary/session-load-list.test.tsx:48-68` | PASS (edge case "unknown format" not met, see Edge Cases) |
| DIARY-33 | keep loaded, "Não foi possível carregar N sessões.", retry only failed | `diary/use-progression.test.tsx:220-264` (`getDay.mock.calls toEqual([['2026-12-09']])`); `diary/progression-list.test.tsx:157-173` | PASS |
| DIARY-34 | indicator + "Carregando sessão X de Y" | `diary/progression-list.test.tsx:137-143` `'Carregando sessão 2 de 2'`; `diary/use-progression.test.tsx:201-216` | PARTIAL: the ActivityIndicator itself is not asserted |

### P2: Leitura offline

| ID | Spec-defined outcome | Test `file:line` + assertion | Result |
| -- | -------------------- | ---------------------------- | ------ |
| DIARY-35 | success stored per user under `calendar:YYYY-MM`, `executions:<id>`, day, cycles | `diary/use-diary-queries.test.tsx:68-95` (padding `calendar:2026-03`); `integration/diary-offline.test.tsx:194-208` `storedWith('calendar:2026-12','executions:10','exercises:<date>')`; `diary/use-progression.test.tsx:289` | PASS |
| DIARY-36 | network/5xx with copy: copy + "Atualizado há <tempo>" + "Tentar de novo" | `integration/diary-offline.test.tsx:177-222` (offline and 503); `routes/diario-index.test.tsx:225-235` `'Atualizado há 3 min'`; `diary/stale-label.test.tsx:16-36`; `diary/use-diary-queries.test.tsx:97-129` | PASS |
| DIARY-37 | 4xx never uses the copy | `integration/diary-offline.test.tsx:226-234`; `diary/use-diary-queries.test.tsx:131-152`; mutant M8 killed | PASS |
| DIARY-38 | invalid copy ignored | `integration/diary-offline.test.tsx:238-246`; `diary/use-diary-queries.test.tsx:155-174` | PASS |
| DIARY-39 | other user never sees previous user's copies | `integration/diary-offline.test.tsx:250-276` (A's `calendar:`/`executions:` erased when B signs in, B sees the error); `diary/use-diary-queries.test.tsx:177`; `diary/use-day-detail.test.tsx:206` (drafts of user 8 ignored) | PASS |

**Status**: all 39 ACs cited; 3 PARTIAL (DIARY-05, DIARY-26, DIARY-34); SPEC-GAPs flagged on DIARY-05, 10, 21, 22, 30.

---

## Edge Cases

- [x] 28/29/30/31-day months with leading empty cells: `diary/calendar.test.ts:6-35`, `diary/month-grid.test.tsx:20-34`
- [x] Day missing from `days[]` renders without marks: `diary/month-grid.test.tsx:47`, `diary/day-cell.test.tsx:14`
- [x] "Today" by local date: `routes/diario-index.test.tsx:135` (uses `localIsoDate`)
- [x] `avg_hr`/`max_hr` null: `diary/heart-rate-block.test.tsx:21-36`
- [ ] **Unknown `actual_weight` format: shown as it came (yes, `diary/loads.test.ts:52`) but variation is still computed when the text has any digit.** `topLoad` (`src/features/diary/domain/loads.ts:1,6`) takes the largest number of any text: `"3x12"` -> 12, `"elástico 2"` -> 2, so a variation such as `+10 kg` can be shown. Only digit-free texts (`'peso livre'`) are tested. Defect against the spec edge case.
- [x] Back from `training/<date>` reloads the day: `routes/diario-date.test.tsx:184-208`

---

## Discrimination Sensor

Scratch: `git worktree` of HEAD, `node_modules` symlinked; each mutant applied, its tests run, file restored with `git checkout`. Depth: expanded (20 mutants).

| # | File:line | Mutation | Killed? |
| - | --------- | -------- | ------- |
| M1 | `src/features/diary/domain/calendar.ts:25` | week starts on Monday | ✅ (3 failed) |
| M2 | `calendar.ts:58` | `>= min` -> `> min` (24th month blocked) | ✅ |
| M3 | `domain/zones.ts:6` | zone regex `[0-5]` -> `[0-6]` | ✅ |
| M4 | `domain/loads.ts:15` | minus U+2212 -> hyphen | ✅ |
| M5 | `loads.ts:13` | remove `'igual'` | ✅ |
| M6 | `loads.ts:6` | top load = first number instead of max | ✅ |
| M7 | `components/exercise-load-row.tsx:20` | drop "Carga registrada:" prefix | ✅ (9 failed) |
| M8 | `src/features/training/queries.ts:56` | fallback also on 4xx (`>= 400`) | ✅ (6 failed) |
| M9 | `domain/done-dates.ts:13` | missing `scheduled_dates` no longer `null` | ✅ |
| M10 | `done-dates.ts:26` | device-concluded date not counted | ✅ |
| M11 | `use-day-detail.ts:56` | confirmed draft still pending (`>=` -> `>`) | ✅ |
| M12 | `use-day-detail.ts:81` | drafts of another user (`'8'`) | ✅ (5 failed) |
| M13 | `use-progression.ts:14` | concurrency 3 -> 4 | ✅ |
| M14 | `components/progression-list.tsx:24-25` | swap order of empty-state messages | ✅ |
| M15 | `components/heart-rate-block.tsx:20` | kcal not rounded | ✅ |
| M16 | `heart-rate-block.tsx:23` | average HR not rounded | ❌ Survived (fixtures use integer HR; spec does not require rounding) |
| M17 | `use-day-detail.ts:136` | suggested `weight` becomes a registered load | ✅ |
| M18 | `src/features/diary/queries.ts` (`diaryKeys.calendar`) | month removed from the query key | ✅ (6 failed) |
| M19 | `use-day-detail.ts:126` | exercises in reverse `order` | ✅ |
| M20 | `use-day-detail.ts:136` | loads failure shows "Sem carga registrada" | ✅ |

**Result**: 19/20 killed. Real tree `git status --porcelain` identical (empty) before and after; worktrees removed and pruned.

---

## Gate Check

- **Commands** (real tree, no pipes, no `;`): `npm run typecheck` exit 0; `npm run lint` exit 0; `npm test` exit 0.
- **Result**: 109 suites, 1650 passed, 0 failed, 0 skipped.
- **Test count before feature** (`ca0f732`, scratch worktree): 83 suites, 1371 tests. **After**: 1650. **Delta**: +279 (26 new files, all in the diff). No existing test deleted or weakened (`training/queries.ts` only gained two `export`s).
- `npx expo-doctor` not re-run by the Verifier (network-dependent; reported green by the author in T30).

### Worker warning ("A worker process has failed to exit gracefully")

- At HEAD it appears in every full run (7/7: default workers, `--maxWorkers=4`, `--maxWorkers=8`). At `ca0f732` (before the feature) it never appears (0/7: default, 2, 4, 8, 12 workers). So it **arrived with this feature's diff**; it is not pre-existing.
- It is **not traceable to one diary test**: the diary files alone (26 suites) never warn; `--runInBand --detectOpenHandles` over the full suite reports no open handle; a per-file `afterAll` probe of `process._getActiveHandles()` found no live timer in any file; and excluding almost any single diary file (even pure ones like `zones.test.ts`, `loads.test.ts` at default workers; any of 8 diary files at 4 workers) makes it go away. It depends on which suite lands last on a worker.
- Candidate cause (not proven): diary route and hook tests that create a `QueryClient` and never `clear()` it while keeping real `setTimeout` (`routes/diario-index.test.tsx:108,116`, `routes/diario-date.test.tsx:96,105`, `diary/use-progression.test.tsx:76`, `diary/use-diary-queries.test.tsx:57`), leaving TanStack gc/retry timers after unmount. `integration/diary-offline.test.tsx:168` and `diary/use-day-detail.test.tsx:112` already do `client.clear()`. The gate is not affected (exit 0).

---

## Decisions where the spec is silent

| Decision | Where | Classification |
| -------- | ----- | -------------- |
| `MonthSummary` shows 0 when a field is missing and nothing when `summary` is missing | `month-summary.tsx:9,17-18`; tested `month-summary.test.tsx:13,29` | Aceitável (0 is what the backend means; no summary means nothing to state). Note: a missing field and a real 0 look the same. |
| `StaleLabel` computes the age only at mount | `stale-label.tsx:18-19` | Aceitável (coarse label; the screen remounts it on each reopen). Can show a stale "há 1 min" on a screen left open; not a data error. |
| Activity without HR = `intensity_zone === 'Sem FC'` or calories present | `heart-rate-block.tsx:28-29` | Precisa de decisão do usuário (spec does not define "atividade"; reasonable default, record it in the spec). |
| HR values rounded (`Math.round`) | `heart-rate-block.tsx:23-24` | Aceitável, but unpinned (M16). Record in spec and add a fractional fixture. |
| Zone outside 0-5 hidden (chip and line) | `zones.ts:6`, `heart-rate-block.tsx:6,27` | Aceitável (follows DIARY-07 literally). |
| Possible duplicate "Tentar de novo" in Progressão (StaleLabel retry reloads all + partial retry button) | `progression-list.tsx:95-97,112` | Defeito menor (a11y/UX): two buttons with the same name and different effects. `day-detail.tsx:60` already avoids this duplication, so the codebase has a pattern for it. |
| Order of empty messages: no cycle -> "Nenhum ciclo ativo." wins over "Disponível depois..." | `progression-list.tsx:24-25`; pinned by `progression-list.test.tsx:98` (M14 killed) | Aceitável (with no cycles the backend version cannot be told; record in spec). |
| "Voltar" button on `diario/[date]` (stack without header) | `src/app/(tabs)/diario/[date].tsx:12-15,59` | Aceitável and needed (header hidden), but untested: no test presses "Voltar" nor checks the `replace('/diario')` fallback. |
| Extra copy "Não foi possível carregar a progressão. Tente de novo." | `src/app/(tabs)/diario/index.tsx:93`; tested `diario-index.test.tsx:308` | Aceitável; not in spec, record it. |

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code / no scope creep | ✅ (read-only feature, no new dependency) |
| Surgical changes | ✅ (`training/queries.ts` only exports two helpers) |
| Matches patterns (readThrough, tokens, `AppApiError`, user-scoped SQLite) | ✅ |
| Colors only from tokens | ✅ (hex checks in component tests; zone tokens in `tokens.ts`) |
| Spec-anchored outcome check | ⚠️ 3 partial, 5 spec-precision gaps |
| Per-layer coverage (domain 1:1; routes happy + edge + error) | ✅ |
| Every test maps to an AC/edge/Done-when | ✅ |
| Documented guidelines followed: `CLAUDE.md`, `AGENTS.md` | ✅ |

---

## Fix Plans (proposed; not applied by the Verifier)

### Fix 1: Unknown `actual_weight` formats must not get a variation (Major)
- **Root cause**: `topLoad` accepts any text with digits (`loads.ts:1,6`).
- **Fix task**: accept only the known formats (`<n>kg`, `<n>-<n>[-<n>]kg`, decimal comma or point; empty = bodyweight) and return `null` otherwise; tests `topLoad('3x12')`, `topLoad('elástico 2')` -> `null`, and `useProgression` with such a load shows no variation.
- **Done when**: spec edge case "formato que o app não entende" covered by a failing-then-passing test.

### Fix 2: Pin heart-rate rounding (Minor)
- Record "FC arredondada" in the spec (DIARY-21) and add a fixture with `avg_hr: 131.6`, `max_hr: 170.4` asserting `'FC média 132 bpm · máxima 170 bpm'` (kills M16).

### Fix 3: "Treino agendado" in the cell (Minor, needs decision)
- Decide whether DIARY-05 requires the words: either add "Treino agendado" to the cell label (e.g. `..., Treino agendado: Treino A, ...`) with a test, or reword DIARY-05 to "nome do treino no rótulo".

### Fix 4: Single "Tentar de novo" in Progressão (Minor)
- When the progression has failed sessions, hide the StaleLabel's button or give the two buttons distinct labels; test that only one button named "Tentar de novo" exists in that state.

### Fix 5: Test the remaining partials (Minor)
- DIARY-34: assert the `ActivityIndicator` while loading. DIARY-26: assert no `console` call with a load during the day flow (spy). `[date]`: press "Voltar" with and without history.

### Fix 6: Worker warning (Minor, test hygiene)
- Add `client.clear()` in `afterEach` of `routes/diario-index.test.tsx`, `routes/diario-date.test.tsx`, and clear the clients created in `diary/use-progression.test.tsx` and `diary/use-diary-queries.test.tsx`; done when three full `npm test` runs print no worker warning.

### Fix 7: Spec text (Cosmetic)
- Record the silent decisions above (activity definition, empty-message order, progression error copy, per-training "Nenhuma carga registrada", MonthSummary zeros).

---

## Requirement Traceability Update

| Requirement | Previous | New |
| ----------- | -------- | --- |
| DIARY-01..04, 06..20, 23..25, 27..33, 35..39 | Implementing | ✅ Verified |
| DIARY-05, DIARY-26, DIARY-34 | Implementing | ⚠️ Verified with partial evidence (Fix 3, Fix 5) |
| DIARY-21, DIARY-22 | Implementing | ✅ Verified (spec gaps, Fix 2, Fix 7) |
| DIARY-32 edge case | Implementing | ❌ Needs fix (Fix 1) |

---

## Summary

**Overall**: ⚠️ PASS-WITH-GAPS

**Spec-anchored check**: 39/39 cited, 36 exact, 3 partial; 5 spec-precision gaps
**Sensor**: 19/20 mutations killed (M16 survived)
**Gate**: typecheck, lint and 1650/1650 tests green

**What works**: calendar grid and navigation window, zone chip from tokens, concluded marks with safe fallback, day detail that never shows the suggested load, pending drafts per user, partial progression retry with limit 3, offline copies only on network/5xx, user isolation.

**Next steps**: route Fix 1 (and optionally Fixes 2-6) to an implementer, decide Fix 3; then re-verify.
