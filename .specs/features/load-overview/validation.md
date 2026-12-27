# load-overview Validation: FAIL

**Date**: 2026-12-27
**Spec**: `.specs/features/load-overview/spec.md`
**Diff range**: `1d7bdd1..e657654`
**Verifier**: independent sub-agent (author ≠ verifier)
**Result**: FAIL (7 injected faults survived, 1 wording defect)

The behavior in the code matches the criteria, except the verb agreement of Fix 1. The FAIL comes mostly from criteria that no test would protect.

---

## Task Completion

No `tasks.md` (implicit tasks, one commit: `e657654`).

---

## Spec-Anchored Acceptance Criteria

Test files: E = `tests/diary/exercise-progress-list.test.tsx`, P = `tests/diary/progression-list.test.tsx`.

| AC | Spec-defined outcome | `file:line` + assertion | Result |
| -- | -------------------- | ----------------------- | ------ |
| CRG-01 | One "Treino" field, the chosen one is the first with a recorded load | `tests/diary/progression-list.test.tsx:88` field shows "Treino A", `:89` `queryByText('Treino B')` null | ❌ GAP: "first with a load" untested, the fixture's first training has loads (mutant M1) |
| CRG-02 | "Escolha o treino" with all trainings, current checked | `tests/diary/progression-list.test.tsx:100` title, `:101` `checked: true`, `:102` `checked: false`, `:322` free workout absent | ✅ |
| CRG-03 | Closes and loads only that training | `tests/diary/progression-list.test.tsx:120` panel gone, `:122` `toHaveBeenLastCalledWith(['2026-12-03'])`, `:123` every call | ✅ |
| CRG-04 | Single training: no panel, no arrow | `tests/diary/progression-list.test.tsx:130` no "Trocar" button, `:131` no `training-field-arrow` | ❌ GAP: "does not open the panel" untested, the field is never pressed (mutant M16) |
| CRG-05 | Cycle name under each training with 2+ cycles | `tests/diary/progression-list.test.tsx:138`, `:140` `getByText('Ciclo Base')`, `:90` absent with one | ✅ |
| CRG-06 | Name with percentage, "a → b kg", decimal comma | `tests/diary/exercise-progress-list.test.tsx:26`, `:32` `'40 → 42,5 kg'`, `:39` | ✅ |
| CRG-07 | "▲ +p%" integer, success color | `tests/diary/exercise-progress-list.test.tsx:25` `'▲ +25%'`, `:33` `'▲ +6%'` | ❌ GAP: color never asserted (M3, M4) |
| CRG-08 | "▼ -p%", warning color | `tests/diary/exercise-progress-list.test.tsx:46` `'▼ -7%'` | ❌ GAP: color never asserted (M2, M4) |
| CRG-09 | "= 0%" and one load | `tests/diary/exercise-progress-list.test.tsx:53`, `:54`, `:55` no arrow | ✅ |
| CRG-10 | "<1%" with direction arrow | `tests/diary/exercise-progress-list.test.tsx:64` `'▲ <1%'` and `'▼ <1%'` | ✅ |
| CRG-11 | "▲ +d kg", "Peso corporal → d kg" | `tests/diary/exercise-progress-list.test.tsx:70`, `:71` | ✅ |
| CRG-12 | "Novo" and the load | `tests/diary/exercise-progress-list.test.tsx:77`, `:78` | ✅ |
| CRG-13 | "Melhor: m kg" only when above the last | `tests/diary/exercise-progress-list.test.tsx:85`, `:86` | ✅ |
| CRG-14 | One sentence with loads, percentage in words, best | `tests/diary/exercise-progress-list.test.tsx:108` `getByLabelText(label).props.accessible` for six sentences | ✅ |
| CRG-15 | Group order | `tests/diary/exercise-progress-list.test.tsx:120` `headers()).toEqual([...])` | ✅ |
| CRG-16 | Own icon, name, count, light background in group color, 4.5:1 | `tests/diary/exercise-progress-list.test.tsx:120` name and count, `:121` `group-icon-*` exists, `tests/ui/contrast.test.ts:44` `toBeGreaterThanOrEqual(4.5)` | ❌ GAP: distinct icons and the tinted background untested (M5, M6) |
| CRG-17 | Empty group has no title | `tests/diary/exercise-progress-list.test.tsx:127` `toEqual(['Subiram, 1'])` | ✅ |
| CRG-18 | Largest to smallest percentage | `tests/diary/exercise-progress-list.test.tsx:140` order `[3,4,1,2,6,5]` | ✅ ⚠️ precision: in "Caíram" the spec does not say signed or magnitude. Code is signed (-2% before -10%), as the prototype |
| CRG-19 | "Sem comparação" with both texts as registered | `tests/diary/exercise-progress-list.test.tsx:148`, `:149` `'40 kg → 3x12'`, `:151` | ✅ ⚠️ precision: a weight side gains " kg" and a comma, so it is not literally "as registered" |
| CRG-20 | "N de M exercícios subiram", M = comparable | `tests/diary/exercise-progress-list.test.tsx:162` `'2 de 3 exercícios subiram'`, `:170` `'1 de 1 exercício subiu'` | ❌ Defect: with M=1 and N=0 the screen says "0 de 1 exercício subiram" (probe on a scratch copy). ⚠️ precision: singular not defined |
| CRG-21 | "Do começo do ciclo até agora · K de A treinos feitos · dd/mm a dd/mm" under the summary | `tests/diary/progression-list.test.tsx:92`, `:149` device-only date, `tests/diary/exercise-progress-list.test.tsx:164` order, `:176` | ✅ |

**Goal** (6 exercises on the first 390x844 screen): not testable in Jest and not measured. Needs a device check.

---

## Discrimination Sensor

Scratch copy from `git archive e657654` under the session scratchpad. Command per mutant: `npx jest tests/diary tests/evolution tests/ui/contrast tests/routes/evolucao tests/routes/diario-index` (876 tests).

| # | File:line | Fault | Killed? |
| - | --------- | ----- | ------- |
| M1 | `src/features/diary/components/progression-list.tsx:53` | Opens on `choices[0]`, not the first with loads | ❌ Survived |
| M2 | `src/features/diary/components/exercise-progress-list.tsx:25` | "Caíram" color warning → success | ❌ Survived |
| M3 | `src/features/diary/components/exercise-progress-list.tsx:24` | "Subiram" color success → textMuted | ❌ Survived |
| M4 | `src/features/diary/components/exercise-progress-list.tsx:99` | Percentage drops the group color | ❌ Survived |
| M5 | `src/features/diary/components/exercise-progress-list.tsx:70` | Tinted background removed | ❌ Survived |
| M6 | `src/features/diary/components/exercise-progress-list.tsx:72` | Every group uses one icon | ❌ Survived |
| M16 | `src/features/diary/components/training-field.tsx:47` | Single training opens the panel | ❌ Survived |
| M7 | `src/features/diary/domain/progress.ts:78` | "<1%" → "0%" | ✅ Killed |
| M8 | `src/features/diary/domain/progress.ts:76` | Percentage over the last load | ✅ Killed |
| M9 | `src/features/diary/domain/progress.ts:50` | Best shown when equal to the last | ✅ Killed |
| M10 | `src/features/diary/domain/progress.ts:48` | Best ignores middle sessions | ✅ Killed |
| M11 | `src/features/diary/domain/progress.ts:85` | kg gains sort first | ✅ Killed |
| M12 | `src/features/diary/domain/progress.ts:84` | Order by kg, not percentage | ✅ Killed |
| M13 | `src/features/diary/domain/progress.ts:92` | Summary counts first records | ✅ Killed |
| M14 | `src/features/diary/components/exercise-progress-list.tsx:50` | Empty group shown | ✅ Killed |
| M15 | `src/features/diary/components/progression-list.tsx:58` | Cycle name with one cycle | ✅ Killed |
| M17 | `src/features/diary/components/progression-list.tsx:41` | Free workout listed | ✅ Killed |
| M18 | `src/features/diary/components/training-field.tsx:72` | Panel stays open | ✅ Killed |
| M19 | `src/features/diary/components/progression-list.tsx:60` | Period dates swapped | ✅ Killed |
| M20 | `src/features/diary/domain/progress.ts:58` | Spoken sentence drops the best | ✅ Killed |
| M21 | `src/features/diary/components/exercise-progress-list.tsx:86` | No stacking with large text | ✅ Killed |

**Sensor depth**: 21 faults
**Sensor outcome**: 14 killed, 7 survived

Real tree after the sensor: `git status --porcelain` showed only `?? design/prototipos/`, as before.

---

## Still-valid behavior

| Behavior | Evidence | Status |
| -------- | -------- | ------ |
| DIARY-28 (count per training, now in the caption by CRG-21) | `tests/diary/progression-list.test.tsx:92`, `:149` | ✅ |
| DIARY-29, DIARY-30 | `tests/diary/progression-list.test.tsx:175`, `:183`, `:193` | ✅ |
| DIARY-31, DIARY-34 | `tests/diary/progression-list.test.tsx:199`, `:218`, `:226` | ✅ |
| DIARY-33, PROG-09 | `tests/diary/progression-list.test.tsx:250`, `:270` | ✅ |
| DIARY-36 | `tests/diary/progression-list.test.tsx:292`, `:299`, `tests/evolution/cargas-view.test.tsx:81` | ✅ |
| FREE-16 | `tests/diary/progression-list.test.tsx:318` | ✅ |
| HARD-09 | `tests/diary/progression-list.test.tsx:309` field and choice at 44 | ✅ |
| Large text | `tests/diary/exercise-progress-list.test.tsx:179` | ✅ narrower than before (direction only) |
| Bodyweight at both ends | the old test was removed with no replacement | ⚠️ untested (`= 0%`, "Peso corporal") |

The removed tests of PROG-01..06, 08 and 10 cover behavior the new spec replaces.

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code, surgical, no scope creep | ✅ |
| Matches patterns (tokens, `Sheet`, lucide) | ✅ |
| Spec-anchored outcome check | ❌ see CRG-01, 04, 07, 08, 16, 20 |
| Guidelines followed: `CLAUDE.md` | ✅ |

UX note (not a criterion): the single-training field is a `disabled` `Pressable` (`training-field.tsx:47`), which screen readers may announce as unavailable. Confirm on a device or render a plain `View`.

---

## Gate Check

- **Gate command**: `npm run typecheck`, `npm run lint`, `npx jest`
- typecheck and lint: clean
- jest with `--maxWorkers=2`: 3879 passed, 0 failed, 216 suites
- The first run with default workers had 37 timeouts in 8 suites while the machine load was about 35
- **Test count before**: 3866 (scratch copy of `1d7bdd1`). **After**: 3879 (+13). No skips

---

## Fix Plans

### Fix 1 (Minor, visible): "0 de 1 exercício subiram"
- `src/features/diary/domain/progress.ts`, `summarizeProgress`: the verb must be singular for one comparable exercise with no rise
- Done when a test asserts "0 de 1 exercício subiu"

### Fix 2 (Major, test): group colors (CRG-07, 08, 16)
- Assert the color of the badge and of the title per group (`toHaveStyle`), and the background color and opacity under the title
- Done when M2 to M5 are killed

### Fix 3 (Minor, test): distinct icons (CRG-16)
- Assert the icon component rendered per group (lesson L-049)
- Done when M6 is killed

### Fix 4 (Minor, test): opening training (CRG-01)
- Fixture whose first training has no recorded load
- Done when M1 is killed

### Fix 5 (Minor, test): single training (CRG-04)
- Press the field and assert "Escolha o treino" is absent
- Done when M16 is killed

---

## Requirement Traceability

Verified: CRG-02, 03, 05, 06, 09 to 15, 17, 18, 19, 21. Needs fix: CRG-01, 04, 07, 08, 16, 20. `spec.md` was not edited.

---

## Summary

**Overall**: ⚠️ Issues. The screen behaves as specified apart from the CRG-20 wording, but the tests do not protect colors, icons, tint, the opening training or the single-training lock.

**Next steps**: apply Fixes 1 to 5 and verify again. Check the 390x844 goal on a device.
