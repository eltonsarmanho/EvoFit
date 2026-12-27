# ux-simplification Validation

**Date**: 2026-12-21
**Spec**: `.specs/features/ux-simplification/spec.md`
**Diff range**: `4273c97..HEAD` (branch `feat/ux-simplification`, HEAD `7bbb5bb`)
**Verifier**: independent sub-agent (author ≠ verifier). Second run: the first was interrupted without a report.

## Validation: PASS ✅ (after fix iteration 1 of 3: the test-hardening gaps F1 to F4 were closed)

### Fix iteration 1 (re-verified by the orchestrator, evidence in the commit that follows this report)

- F1 (UXS-22): `tests/diary/day-detail.test.tsx` renders `DayDetail` with `concluded` and `share`, asserts "Abrir treino" right after "Compartilhar treino" and the primary color only on the first. `tests/share/share-route.test.tsx` now compares against "Abrir treino", the label a concluded day really has.
- F2 (UXS-09): `tests/routes/training-route.test.tsx` asserts no "Encerrar" while a concluded workout is being corrected.
- F3 (UXS-39): `tests/ui/sheet.test.tsx` asserts the 44 pt of "Fechar" and "Desfazer" and `animationType` `fade` and `none` with reduced motion.
- F4: the flaky `findBy` calls of `tests/routes/relogios-route.test.tsx` have a 5 s timeout. The Assumptions of the spec now log "Encerrar" hidden in the Treino Livre, the removed texts and the extra links of the day sheet.
- Sensor re-run in an isolated worktree (removed): mutants M3, M9, M17 and M18 were reinjected and are now all killed (4 of 4 tests fail with the mutant, the baseline passes). Final tally: 18 injected, 18 killed.
- Gate after the fixes: `npx jest` 211 suites, 3790 tests passed, typecheck and lint clean.


---

## Task Completion

| Task | Status | Notes |
| ---- | ------ | ----- |
| T1 to T16 | ✅ Done | All 16 marked Done in `tasks.md`. T16 (docs and 1.0.7) is a gate-only task. |

---

## Gate Check

- **Gate command**: `npx jest`, then `npm run typecheck`, then `npm run lint` (never together)
- **Result**: jest 211 suites, 3784 tests passed, 0 failed, 0 skipped. `tsc --noEmit` clean. `expo lint` clean (no output of problems).
- **Test count before feature** (4273c97, counted by running jest in a throwaway worktree): 3717. **After**: 3784. **Delta**: +67. One suite was deleted with its feature (`tests/training/progress-bar.test.tsx`, the removed `progress-bar.tsx`, replaced by `exercise-bars`), no loss of an assertion that still applies.
- **Flake found**: the first full jest run after the checkout had 4 failures in `tests/routes/relogios-route.test.tsx` (`Unable to find an element with role: button, name: /^Relógio Polar\./`). The file passes alone (5/5) and the second full run passed 3784/3784. The `findBy*` calls there use the default 1 s timeout, which is too tight on a cold transform cache. Logged as a Minor.

---

## Spec-Anchored Acceptance Criteria

Legend: impl = implementation, test = `file:line` of the test whose assertion targets the outcome.

### P1: Treinar com uma ação por vez

| Criterion | Spec-defined outcome | impl · test + assertion | Result |
| --------- | -------------------- | ----------------------- | ------ |
| UXS-01 | footer button "Concluir série N de M" ticks the first open set, set numbers stay tappable | `src/features/training/components/exercise-card.tsx:188-191` · `tests/training/exercise-card.test.tsx:767` `toggleSet.mock.calls` `[[1]]`, 3 checkboxes. Route: `tests/routes/training-route.test.tsx:912` | ✅ PASS |
| UXS-02 | concluded/held/skipped shows "Próximo exercício", "Ver resumo" or "Salvar alteração" | `exercise-card.tsx:194-198` · `exercise-card.test.tsx:792` (it.each both labels, `onAdvance` called), `:802` skipped. "Salvar alteração" asserted at `exercise-card.test.tsx:480` (list of names) | ✅ PASS |
| UXS-03 | arrows "Exercício anterior"/"seguinte", one tappable segment per exercise with label "Exercício N: nome" and "feito", "Exercício N de M", "K feitos" | `exercise-card.tsx:206-208`, `src/features/training/components/exercise-bars.tsx:22,44` · `exercise-card.test.tsx:809`, `tests/routes/training-route.test.tsx:960` (`'Exercício 3: Exercício 3, feito'`, `'1 de 3 exercícios feitos'`) | ✅ PASS |
| UXS-04 | small "Vídeo" button in the card, no 16:9 area, same `video.ts` rules | `src/features/training/components/video-links.tsx:99-103` · `exercise-card.test.tsx:626` (`aspectRatio` undefined, "Vídeo" text, after the heading) | ✅ PASS |
| UXS-05 | "Anterior: <carga> kg em dd/mm", "Vazio é peso corporal." only with empty field, badge only when not plain "Não concluído" | `single-load.tsx:16,60`, `exercise-card.tsx:232` · `tests/training/set-table.test.tsx:290` (`'Anterior: 30 kg em 14/12'`), `exercise-card.test.tsx:818`, `:503` | ✅ PASS |
| UXS-06 | "Marcar todas as séries" ticks and concludes, offers "Desfazer" that restores the ticks | `exercise-card.tsx:158-170` · `exercise-card.test.tsx:828` (`setChecks([true,true,true])`, `undoCheckAll([true,false,false])`), route `training-route.test.tsx:924` (record removed, ticks back) | ✅ PASS |
| UXS-07 | switch "Contar descanso (N s)" writes the Perfil preference, says "Ligado. A contagem começa quando você marcar uma série." | `exercise-card.tsx:287-301` · `exercise-card.test.tsx:874` (`rest_timer_enabled` true, exact text) | ✅ PASS |
| UXS-08 | while resting: "Descanso mm:ss", "+15 s", "Pular" beside the main button | `src/features/training/components/rest-timer.tsx:44-58`, in the footer `exercise-card.tsx:204` · `tests/training/rest-timer.test.tsx:15-21` (`'01:12'`, "+15 s", "Pular"). No UXS-08 tag, and no card-level test that the rest sits in the footer with the main button | ⚠️ Spec-precision gap (placement unasserted) |
| UXS-09 | "Encerrar" in the top bar while not concluded, goes to the summary | `src/app/training/[date].tsx:207-215` · `training-route.test.tsx:972` (summary shown, button gone there). No test that it disappears once the workout is concluded, and `!workout.free` hides it for the Treino Livre (not in the spec) | ⚠️ Partial |

### P1: Terminar o treino

| Criterion | Spec-defined outcome | impl · test | Result |
| --------- | -------------------- | ----------- | ------ |
| UXS-10 | title "Você fez os N exercícios" / "K de N", rows open the exercise, load on done, "X de Y séries · conta como não feito" | `src/features/training/components/workout-summary.tsx:96,126` · `tests/training/workout-summary.test.tsx:28-52`, `training-route.test.tsx:786` | ✅ PASS |
| UXS-11 | text "Depois de concluir não dá para desmarcar. As cargas ainda podem ser corrigidas." and one-tap "Concluir treino" with no alert | `workout-summary.tsx:108,135,207` · `workout-summary.test.tsx:98` (`alert` not called, `onFinish` once) | ✅ PASS |
| UXS-12 | optional reason for all, "Motivos diferentes por exercício", "Encerrar com N pendente(s)" confirmation, "As séries já marcadas neles não são guardadas." only with a ticked set | `workout-summary.tsx:107-120,198` · `workout-summary.test.tsx:55-90,110` (exact title, text, buttons `['Voltar','Encerrar treino']`; singular without the sets sentence) | ✅ PASS |
| UXS-13 | "Treino concluído", what was done, "Compartilhar treino" only with at least one done, "Voltar ao Início", "Corrigir cargas" | `src/features/training/components/workout-done.tsx:39-52` · `tests/training/workout-done.test.tsx:13-34`, `training-route.test.tsx:514` | ✅ PASS |

### P1: Começar e agendar

| Criterion | Spec-defined outcome | impl · test | Result |
| --------- | -------------------- | ----------- | ------ |
| UXS-14 | "Nenhum treino marcado para hoje", next scheduled, "Treinar hoje" | `src/features/home/components/today-card.tsx:84-86` · `tests/home/today-card.test.tsx:106-120`, `tests/routes/home.test.tsx:224` | ✅ PASS |
| UXS-15 | sheet "Qual treino você vai fazer?" with the trainings of the cycles that cover today, Treino Livre included | `today-card.tsx` (sheet) · `today-card.test.tsx:131` (cycle starting later excluded, `schedule` not called) | ✅ PASS |
| UXS-16 | schedule today, open execution only after server confirmation, refusal keeps the sheet with the reason | `today-card.tsx` + `src/features/diary/use-schedule-choice.ts` · `today-card.test.tsx:140` (`push` not called until `confirm`, then `/training/2026-12-09`), `:158` | ✅ PASS |
| UXS-17 | offline disables every scheduling action and says "Agendar precisa de internet." | `src/features/training/use-schedule.ts:13` · `today-card.test.tsx:167`, `tests/training/training-actions.test.tsx:174`, `tests/diary/schedule-day.test.tsx:34`, `tests/routes/diario-schedule.test.tsx:257` | ✅ PASS |
| UXS-18 | "N exercícios · feito há N dias" or "ainda não feito", "Z3 moderada" only when the zone of that day is known | `src/features/diary/domain/training-line.ts:20-36` · `tests/diary/training-line.test.ts:22-45` (exact strings) | ✅ PASS |
| UXS-19 | day sheet by state: list, "Começar treino"/"Abrir treino" + "Remover agendamento", "Ver cargas e detalhes", "Nenhum treino neste dia." | `src/features/diary/components/day-sheet.tsx:60-103` · `tests/routes/diario-sheet.test.tsx:157-222` | ✅ PASS |
| UXS-20 | confirmation "<treino>: dd/mm." with "Desfazer" through the AD-005 removal | `src/features/diary/use-schedule-undo.ts` · `diario-sheet.test.tsx:224-262` (`'Treino A: 10/12.'`, 409 text, offline text), `tests/ui/sheet.test.tsx:45` | ✅ PASS |
| UXS-21 | month arrows beside the name, "N concluídos" and "N agendados", zone chip on days and legend in words of only present zones | `src/features/diary/components/month-header.tsx:22`, `month-summary.tsx:31-32` · `tests/diary/month-summary.test.tsx:8-50` | ✅ PASS |
| UXS-22 | concluded day: "Compartilhar treino" as main action in the footer and "Abrir treino" below | `src/features/diary/components/day-detail.tsx:124-130` · **no effective test**: `tests/share/share-route.test.tsx:424-425` asserts `indexOf('Compartilhar treino') > indexOf('Iniciar treino')` on a day where the label is not "Iniciar treino" (the old SHARE-01 assertion, `-1` makes it vacuous) | ❌ GAP (see sensor mutant M3) |
| UXS-23 | detail: "Treinar hoje" / "Começar treino" / "Continuar treino" / "Você já treinou hoje." / "Hoje já tem X." | `src/features/training/components/training-actions.tsx:47-54` · `training-actions.test.tsx:63-118` | ✅ PASS |
| UXS-24 | "Agendar para outro dia" lists up to 7 free days, one tap schedules with "Desfazer" | `training-actions.tsx` · `training-actions.test.tsx:121-172` (`[5,7,8,9,10,11,12]`, `unschedule('2026-12-05')`) | ✅ PASS |

### P1: Quatro abas e evolução da carga

| Criterion | Spec-defined outcome | impl · test | Result |
| --------- | -------------------- | ----------- | ------ |
| UXS-25 | tabs Início, Treinos, Evolução, Perfil, views Calendário and Meus treinos, `/diario` and `/treinos` still open | `src/app/(tabs)/_layout.tsx`, `src/app/(tabs)/(treinos)/` · `tests/routes/diario-tab.test.tsx:44` (`['Início','Treinos','Evolução','Perfil']`), `treinos-layout.test.tsx:31`, `diario-index.test.tsx:305` | ✅ PASS |
| UXS-26 | Cargas first, side by side trainings, "K de N treinos feitos. Compara o primeiro registro do ciclo com o último." | `src/features/evolution/components/evolution-screen.tsx:36,49` · `tests/routes/evolucao.test.tsx:143`, `tests/diary/progression-list.test.tsx:77-90` | ✅ PASS |
| UXS-27 | Esforço: status in words, chart, "Como ler", then period/intensity/weeks only after "Ver intensidade, semanas e período" (and "Mostrar menos") | `src/features/evolution/components/training-view.tsx:364-367` · `tests/evolution/training-view.test.tsx:190-205`, `evolucao.test.tsx:154`. The order status → chart → "Como ler" is not asserted | ⚠️ Partial (order unasserted) |

### P2: Início enxuto, Peso, Perfil, Compartilhar

| Criterion | Spec-defined outcome | impl · test | Result |
| --------- | -------------------- | ----------- | ------ |
| UXS-28 | a week day opens the same sheet, "Toque num dia para ver ou agendar." | `src/features/home/components/week-card.tsx:109` · `tests/home/week-card.test.tsx:169` | ✅ PASS |
| UXS-29 | one line "Último treino: X, dd/mm", hidden when today is concluded | `src/features/home/components/recent-list.tsx:23` · `tests/home/recent-list.test.tsx:18-45`, `home.test.tsx:184` | ✅ PASS |
| UXS-30 | one line per watch, "Trocar de relógio" on the watch screen | `src/features/watches/components/switch-watch.tsx` · `tests/routes/relogios-route.test.tsx:81`, `tests/garmin/garmin-screen.test.tsx:348,358`, `tests/profile/polar-screen.test.tsx:703`, `tests/watches/watches-card.test.tsx:51` | ✅ PASS |
| UXS-31 | concluded: "Concluído hoje", share, "Ver cargas e detalhes". Scheduled: "Treino de hoje", name, exercises, "Começar/Continuar treino" | `today-card.tsx:48-75` · `today-card.test.tsx:71-104`, `home.test.tsx:224` | ✅ PASS |
| UXS-32 | sheet with weight first, last value, "−"/"+" of 0,1 kg, "Salvar X kg", the rest behind "Outra data, gordura, cintura e bioimpedância" | `src/features/evolution/components/measurement-form.tsx:258-272` · `tests/evolution/measurement-form.test.tsx:518-560` | ✅ PASS |
| UXS-33 | same weight as the last and no other field: "É o mesmo peso de dd/mm. Toque de novo para confirmar.", saves on the second tap | `measurement-form.tsx:208-221,264` · `measurement-form.test.tsx:546-556` | ✅ PASS |
| UXS-34 | Perfil list: card with initials, name, e-mail, height and weight "Editar", watch row, "Contar descanso", Aparência, Trocar senha, Política de privacidade, Sair, Excluir minha conta, no main button | `src/features/profile/components/profile-screen.tsx:110-133` · `tests/profile/profile-screen.test.tsx:107-121`, `tests/profile/domain.test.ts:26`. "Aparência" is asserted only in `tests/settings/settings-section.test.tsx:22`, not in the screen test, and the order is not asserted | ✅ PASS (⚠️ minor: Aparência row not asserted on the screen) |
| UXS-35 | Compartilhar opens with the art and "Compartilhar", "Usar minha foto" and "Personalizar", the choices inside | `src/features/share/components/share-composer.tsx:146-154` · `tests/share/share-photo.test.tsx:54-70` | ✅ PASS |

### Edge cases

| Criterion | Spec-defined outcome | impl · test | Result |
| --------- | -------------------- | ----------- | ------ |
| UXS-36 | last open set with an invalid load: set ticked, not concluded, "Concluir exercício" disabled with the load error | `exercise-card.tsx:134,193` · `exercise-card.test.tsx:337-347` (all ticked + invalid: disabled, `conclude` not called, error text) and the older `NEXT-01, NEXT-07: ... an invalid load stops the conclusion by the tick` (killed mutant M1). The UXS-tagged test `:866` asserts only "Marcar todas as séries" disabled (weaker than the spec, tag misleading) | ✅ PASS (⚠️ minor: tag points to the weaker test) |
| UXS-37 | refused "Desfazer" says the reason | `exercise-card.tsx:166` · `exercise-card.test.tsx:857` (4 exact messages), `diario-sheet.test.tsx:246-262` | ✅ PASS |
| UXS-38 | "Nenhum ciclo ativo neste dia." with no list | `src/features/diary/use-day-scheduling.ts:11` · `diario-sheet.test.tsx:175`, `today-card.test.tsx:175` | ✅ PASS |
| UXS-39 | `minTouch`, screen reader label, `largeText`, reduced motion in every new component | `src/components/ui/sheet.tsx:22,43,68`, `undo-toast.tsx:89` · `tests/ui/sheet.test.tsx:11-62` covers the Sheet roles and close paths only. No test for reduced motion, `largeText` or the 44 pt of `Sheet` and `UndoToast`, and the sheet has no `largeText` branch (it scrolls) | ⚠️ Spec-precision gap |

**Status**: 34 PASS (UXS-34 and 36 with a minor note), 4 partial or precision gaps (UXS-08, 09, 27, 39), 1 GAP (UXS-22: the only test of the order is vacuous and mutant M3 survived). No criterion lacks an implementation.

---

## Discrimination Sensor

Isolated `git worktree` at HEAD (`node_modules` symlinked, removed afterwards). Real tree `git status --porcelain` before: `?? design/prototipos/`. After: `?? design/prototipos/` plus this report only.

| # | File:line | Mutation | Tests run | Killed? |
| - | --------- | -------- | --------- | ------- |
| M1 | `src/features/training/components/exercise-card.tsx:134` | `completes && !hasInvalidLoad` → `completes` (UXS-36: concludes with an invalid load) | exercise-card, training-route | ✅ Killed (`NEXT-01, NEXT-07 ... invalid load stops the conclusion by the tick`) |
| M2 | `exercise-card.tsx:198` | swap "Próximo exercício" and "Ver resumo" (UXS-02) | exercise-card | ✅ Killed (3 tests) |
| M3 | `src/features/diary/components/day-detail.tsx:124-130` | "Abrir treino" before "Compartilhar treino" and no secondary variant (UXS-22) | tests/diary, tests/share, diario-date | ❌ **Survived** (696 passed) → fix task F1 |
| M4 | `src/features/home/components/train-today-sheet.tsx:23` | open the execution even when the schedule was refused (UXS-16) | today-card | ✅ Killed (refusal test) |
| M5 | `measurement-form.tsx:221` | never ask the second tap for the same weight (UXS-33) | measurement-form | ✅ Killed |
| M6 | `src/features/diary/domain/training-line.ts:32` | always add a zone (UXS-18) | training-line | ✅ Killed (2 tests) |
| M7 | `exercise-card.tsx:165` | "Desfazer" restores all-unticked instead of the previous ticks (UXS-06) | exercise-card, training-route | ✅ Killed (2 tests) |
| M8 | `workout-summary.tsx:109` | complete workout also asks the confirmation (UXS-11) | workout-summary | ✅ Killed |
| M9 | `src/app/training/[date].tsx:208` | "Encerrar" also while a concluded workout is reviewed (UXS-09) | training-route | ❌ **Survived** (67 passed) → fix task F2 |
| M10 | `day-sheet.tsx:92` | flip "Começar treino" (today) and "Abrir treino" (UXS-19) | diario-sheet, diario-index | ✅ Killed (2 tests) |
| M11 | `evolution-screen.tsx:49` | default view Esforço instead of Cargas (UXS-26) | evolucao, tests/evolution | ✅ Killed |
| M12 | `share-composer.tsx:68` | choices open by default (UXS-35) | tests/share | ✅ Killed (many) |
| M13 | `src/features/diary/domain/free-days.ts:4` | 7 → 8 free days (UXS-24) | training-actions, tests/diary | ✅ Killed |
| M14 | `recent-list.tsx:21` | ignore `hidden` (UXS-29, hidden when today is concluded) | recent-list, home | ✅ Killed |
| M15 | `exercise-card.tsx:52` | change the "Ligado. A contagem começa..." text (UXS-07) | exercise-card | ✅ Killed |
| M16 | `use-schedule.ts:13` | offline text changed (UXS-17) | home, training-actions, schedule-day, diario-schedule | ✅ Killed (4 files) |
| M17 | `src/components/ui/sheet.tsx:30` | ignore reduced motion (UXS-39) | tests/ui, diario-sheet, tests/home | ❌ **Survived** → fix task F3 |
| M18 | `sheet.tsx:68` | "Fechar" 44 pt → 24 pt (UXS-39) | same | ❌ **Survived** → fix task F3 |

**Sensor depth**: lightweight, widened to 18 mutants over the whole feature (the feature touches data the student records, so the extra breadth).
**Result**: 14/18 killed, 4 survived (M3, M9, M17, M18) in the first run. All four are test-strength gaps and are killed after fix iteration 1 (18/18). The implementation was right in each case.

---

## Features the old screens offered that are now unreachable

Compared the removed strings of `git diff 4273c97..HEAD -- src` with the current tree.

| Old offer | Now | Verdict |
| --------- | --- | ------- |
| "Ver treinos" on a day without workout | "Treinar hoje" (UXS-14) | relocated |
| "Ver no Diário" on the concluded card | "Ver cargas e detalhes" | relocated |
| "Revisar exercícios" on the concluded workout | "Corrigir cargas" (UXS-13) | relocated |
| "Trocar frase" in the share composer | still in `src` (under "Personalizar") | reachable |
| Diário "Progressão" view | Evolução > Cargas (UXS-26) | relocated |
| "Voltar aos exercícios" on the summary of an open workout | removed. The student goes back by the segments, the arrows or a tap on a row | ⚠️ not listed in the Assumptions (minor, the segments cover it) |
| "Nenhum treino concluído ainda." on the Início recent list | removed, the line is hidden when there is none (UXS-29) | consistent with the spec, not listed |
| Day screen `diario/[date]` by tapping a calendar day | the sheet opens first, "Ver cargas e detalhes" / "Ver exercícios do dia" / "Ver detalhes do dia" (heart rate only day) lead to it | reachable. "Ver exercícios do dia" and "Ver detalhes do dia" are not in the spec |
| "Encerrar" for the Treino Livre | hidden by `!workout.free` (`[date].tsx:208`) | ⚠️ undocumented, free workout is one card so the summary is not needed |

Nothing the student could do before was lost.

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code, no single-use abstraction | ✅ `Sheet`, `UndoToast`, `TrainingChoices`, `DaySheet` are each used by two or more screens, as the design says |
| Surgical changes, only the files the tasks name | ✅ 119 files, all inside the 16 task scopes plus their tests |
| Matches existing patterns (tokens, hooks, `StatusMessage`/`useAnnounce`, `minTouch`) | ✅ |
| Spec-anchored outcome check | ⚠️ see UXS-22, 39 and the partials |
| Per-layer coverage: domain 1:1, routes happy+edge+error | ⚠️ routes cover the three paths for scheduling and the workout. Not for "Encerrar" after conclusion |
| Every test maps to an AC | ✅ one stale assertion: `share-route.test.tsx:425` still asserts the pre-feature order and is vacuous now |
| Documented guidelines followed | `CLAUDE.md` (punctuation, accessibility, tokens). Typecheck, lint and 211 suites pass |

---

## Edge Cases

- [x] Invalid load on the last set (UXS-36): handled (M1 killed).
- [x] Refused "Desfazer" (UXS-37): four reasons asserted.
- [x] No active cycle (UXS-38): asserted in two places.
- [x] Offline scheduling, stored copy of the list, refusal keeps the sheet: asserted.
- [ ] UXS-39 on the new components: not asserted beyond the `Sheet` roles (M17, M18 survived).

---

## Fix Plans

### F1 (Major, test): the order of share and open in a concluded day (UXS-22)
- **Root cause**: `tests/share/share-route.test.tsx:424-425` keeps the old SHARE-01 check (`share` below "Iniciar treino"). On a concluded day the label is "Abrir treino", so `indexOf('Iniciar treino')` is `-1` and the check is always true. `tests/diary/day-detail.test.tsx:92` never renders a `share` prop.
- **Fix task**: in `tests/diary/day-detail.test.tsx` render `DayDetail` with `concluded` and `share={{ state: 'done', onShare }}` and assert `labels` order `['Compartilhar treino', 'Abrir treino']` and that "Compartilhar treino" has the primary variant. Fix `share-route.test.tsx:425` to the new order.
- **Done when**: mutant M3 is killed.

### F2 (Minor, test): "Encerrar" is gone when the workout is concluded (UXS-09)
- **Fix task**: in `tests/routes/training-route.test.tsx`, conclude the workout, tap "Corrigir cargas" and assert `queryByRole('button', { name: 'Encerrar' })` is null. Decide in the spec whether the Treino Livre hides it on purpose and say so in the Assumptions.
- **Done when**: mutant M9 is killed.

### F3 (Minor, test): accessibility of the new components (UXS-39)
- **Fix task**: in `tests/ui/sheet.test.tsx` assert `animationType` `'none'` when reduced motion is on and the `Fechar` target `>= minTouch` (`StyleSheet.flatten`), and the same 44 pt check for "Desfazer" in `UndoToast`. Add the live message for `UndoToast` (`useAnnounce` called).
- **Done when**: M17 and M18 are killed.

### F4 (Minor, tests): small precision items
- UXS-08: one card-level test that `RestTimer` and the main button share the footer. UXS-27: assert the order status, chart, "Como ler". UXS-34: assert the "Aparência" header on the Perfil screen. UXS-36: retag `exercise-card.test.tsx:866`. Relogios route test `tests/routes/relogios-route.test.tsx:77,85` uses the default `findBy` timeout and flaked once under a cold cache: give it `{ timeout: 3000 }`.

---

## Requirement Traceability Update

| Requirement | Previous | New |
| ----------- | -------- | --- |
| UXS-01 to 07, 10 to 21, 23 to 26, 28 to 38 | Pending | ✅ Verified |
| UXS-08, 09, 27, 39 | Pending | ⚠️ Verified in code, test precision gap (F2, F3, F4) |
| UXS-22 | Pending | ❌ Needs a test (F1). The code matches the spec |

---

## UX improvement ideas (for the handoff, not defects)

1. **Sheet on Android and large text**: `Sheet` is a `Modal` with `animationType` fade and a `SafeAreaView` bottom edge. Check on a device that the bottom inset is right inside the Modal (it has its own root) and try a slide-up with `useReduceMotion` falling back to none, as the Material 3 bottom sheet does.
2. **Sheet focus return**: when the sheet closes, return the screen reader focus to the day or button that opened it (`useFocusOnOpen` only handles the opening). Without it TalkBack and VoiceOver restart from the top of the screen.
3. **UndoToast and the footer**: the toast has no time limit (good for WCAG 2.2.1), but on a long workout it sits above the main button and can push the footer up on large text. Test it with font scale 2.0.
4. **"Encerrar" for the Treino Livre**: the student cannot reach the summary from the top, only by the main button. State the choice in the spec.
5. **Offline in the day sheet**: "Remover agendamento" says "Remover precisa de internet." only after the button is disabled. Put the sentence next to the button before the first tap for the disabled state, as the scheduling already does.
6. **Same weight confirmation**: the second tap relies on a text under the field. Announce it (`useAnnounce`) so the screen reader hears "Toque de novo para confirmar" at once. Check that it does.
7. **Segments with many exercises**: with 12 or more exercises, each segment becomes narrower than 24 px (the WCAG 2.5.8 floor the spec cites). Cap the segments or scroll them, and keep the arrows as the 44 pt path.
8. **Calendar legend**: the zone legend in words is the only non-color carrier on the day chips. Check contrast of the `zone0..zone5` chips in dark mode with the existing contrast test.
9. **Test hygiene**: jest `findBy*` defaults are tight for the route tests on a cold cache. A global `asyncUtilTimeout` of 3000 in `tests/setup-*.js` removes the flake without touching assertions.

---

## Summary

**Overall**: ⚠️ Issues (behavior ready, tests need hardening)

**Spec-anchored check**: 34/39 criteria matched the spec outcome with an exact assertion (UXS-34 and 36 with a minor note). UXS-08, 09, 27, 39 are spec-precision partials, UXS-22 has no effective test.
**Sensor**: 14/18 mutations killed. Survivors: M3 (UXS-22), M9 (UXS-09), M17 and M18 (UXS-39).
**Gate**: jest 3784 passed, 0 failed (one cold-cache flake on the first run), typecheck and lint clean.

**What works**: all four stories behave as the spec says in the code read. The main button flow, undo, summary, one-tap scheduling with server confirmation, the day sheet, the four tabs, Cargas, the weight form and the Perfil list are covered with exact-string assertions that killed 14 of 18 faults.

**Issues found**: F1 to F4 above, all test-only.

**Next steps**: implement F1 to F3 (about 5 small tests), re-run the sensor on M3, M9, M17, M18 and re-verify.

