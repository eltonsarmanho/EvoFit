# load-overview Validation: PASS

**Date**: 2026-12-27
**Spec**: `.specs/features/load-overview/spec.md`
**Diff range**: `1d7bdd1..905c91c`
**Verifier**: independent sub-agent (author ≠ verifier)
**Result**: PASS (21/21 criteria, 25/25 injected faults killed)

Second round. The first round (`1d7bdd1..e657654`) found 7 surviving faults and the wording "0 de 1 exercício subiram". Commit `905c91c` fixes all of them.

---

## Task Completion

No `tasks.md` (implicit tasks, commits `e657654` and `905c91c`).

---

## Spec-Anchored Acceptance Criteria

Test files: E = `tests/diary/exercise-progress-list.test.tsx`, P = `tests/diary/progression-list.test.tsx`.

| AC | Spec-defined outcome | `file:line` + assertion | Result |
| -- | -------------------- | ----------------------- | ------ |
| CRG-01 | One "Treino" field, the chosen one is the first with a recorded load | `tests/diary/progression-list.test.tsx:157` `within(field()).getByText('Treino A')` with the first training without loads | ✅ |
| CRG-02 | "Escolha o treino" with all trainings, current checked | `tests/diary/progression-list.test.tsx:100` title, `:101` `checked: true`, `:102` `checked: false`, `:322` free workout absent | ✅ |
| CRG-03 | Closes and loads only that training | `tests/diary/progression-list.test.tsx:120` panel gone, `:122` `toHaveBeenLastCalledWith(['2026-12-03'])`, `:123` every call | ✅ |
| CRG-04 | Single training: no panel, no arrow | `tests/diary/progression-list.test.tsx:131` no arrow, `:133` panel absent after a press, `:134` not disabled | ✅ |
| CRG-05 | Cycle name under each training with 2+ cycles | `tests/diary/progression-list.test.tsx:141`, `:143` `getByText('Ciclo Base')` | ✅ |
| CRG-06 | Name with percentage, "a → b kg", decimal comma | `tests/diary/exercise-progress-list.test.tsx:26`, `:32` `'40 → 42,5 kg'`, `:39` | ✅ |
| CRG-07 | "▲ +p%" integer, success color | `tests/diary/exercise-progress-list.test.tsx:25` `'▲ +25%'`, `:212` to `:214` `toHaveStyle({ color })` with success | ✅ |
| CRG-08 | "▼ -p%", warning color | `tests/diary/exercise-progress-list.test.tsx:46` `'▼ -7%'`, `:214` `toHaveStyle({ color })` with warning | ✅ |
| CRG-09 | "= 0%" and one load | `tests/diary/exercise-progress-list.test.tsx:53`, `:54`, `:55` no arrow | ✅ |
| CRG-10 | "<1%" with direction arrow | `tests/diary/exercise-progress-list.test.tsx:64` `'▲ <1%'` and `'▼ <1%'` | ✅ |
| CRG-11 | "▲ +d kg", "Peso corporal → d kg" | `tests/diary/exercise-progress-list.test.tsx:70`, `:71` | ✅ |
| CRG-12 | "Novo" and the load | `tests/diary/exercise-progress-list.test.tsx:77`, `:78` | ✅ |
| CRG-13 | "Melhor: m kg" only when above the last | `tests/diary/exercise-progress-list.test.tsx:85`, `:86` | ✅ |
| CRG-14 | One sentence with loads, percentage in words, best | `tests/diary/exercise-progress-list.test.tsx:108` `getByLabelText(label).props.accessible` for six sentences | ✅ |
| CRG-15 | Group order | `tests/diary/exercise-progress-list.test.tsx:120` `headers()).toEqual([...])` | ✅ |
| CRG-16 | Own icon, name, count, light background in group color, 4.5:1 | `tests/diary/exercise-progress-list.test.tsx:212` title color, `:213` `toHaveStyle({ backgroundColor: color, opacity: groupTint })`, `:243` `size).toBe(5)` distinct icons, `tests/ui/contrast.test.ts:44` | ✅ |
| CRG-17 | Empty group has no title | `tests/diary/exercise-progress-list.test.tsx:127` `toEqual(['Subiram, 1'])` | ✅ |
| CRG-18 | Largest to smallest percentage | `tests/diary/exercise-progress-list.test.tsx:140` order `[3,4,1,2,6,5]` | ✅ ⚠️ precision: in "Caíram" the spec does not say signed or magnitude. Code is signed (-2% before -10%), as the prototype |
| CRG-19 | "Sem comparação" with both texts as registered | `tests/diary/exercise-progress-list.test.tsx:148`, `:149` `'40 kg → 3x12'`, `:151` | ✅ ⚠️ precision: a weight side gains " kg" and a comma, so it is not literally "as registered" |
| CRG-20 | "N de M exercícios subiram", M = comparable | `tests/diary/exercise-progress-list.test.tsx:162` `'2 de 3 exercícios subiram'`, `:170`, `:193` `'0 de 1 exercício subiu'` | ✅ ⚠️ precision: the spec does not define the singular |
| CRG-21 | "Do começo do ciclo até agora · K de A treinos feitos · dd/mm a dd/mm" under the summary | `tests/diary/progression-list.test.tsx:91`, `:165` device-only date, `tests/diary/exercise-progress-list.test.tsx:164` order, `:176` | ✅ |

**Goal** (6 exercises on the first 390x844 screen): not testable in Jest and not measured. Needs a device check.

---

## Discrimination Sensor

Scratch copy from `git archive 905c91c` under the session scratchpad. Command per mutant: `npx jest tests/diary tests/evolution tests/ui/contrast tests/routes/evolucao tests/routes/diario-index` (883 tests). M1 to M6 and M16 survived the first round.

| # | File:line | Fault | Killed? |
| - | --------- | ----- | ------- |
| M1 | `src/features/diary/components/progression-list.tsx:53` | Opens on `choices[0]` | ✅ Killed |
| M2 | `src/features/diary/components/exercise-progress-list.tsx:25` | "Caíram" color warning → success | ✅ Killed |
| M3 | `src/features/diary/components/exercise-progress-list.tsx:24` | "Subiram" color success → textMuted | ✅ Killed |
| M4 | `src/features/diary/components/exercise-progress-list.tsx:99` | Percentage drops the group color | ✅ Killed |
| M5 | `src/features/diary/components/exercise-progress-list.tsx:70` | Tinted background removed | ✅ Killed |
| M6 | `src/features/diary/components/exercise-progress-list.tsx:72` | Every group uses one icon | ✅ Killed |
| M16a | `src/features/diary/components/training-field.tsx:48` | Single-training branch removed | ✅ Killed |
| M16b | `src/features/diary/components/training-field.tsx:50` | Single-training view opens the panel (mutant type-checks) | ✅ Killed |
| M22 | `src/features/diary/domain/progress.ts:95` | Singular verb fix reverted | ✅ Killed |
| M23 | `src/features/diary/components/exercise-progress-list.tsx:70` | Tint opacity 1 | ✅ Killed |
| M24 | `src/features/diary/components/exercise-progress-list.tsx:70` | Tint in textMuted | ✅ Killed |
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
| M18 | `src/features/diary/components/training-field.tsx:81` | Panel stays open | ✅ Killed |
| M19 | `src/features/diary/components/progression-list.tsx:60` | Period dates swapped | ✅ Killed |
| M20 | `src/features/diary/domain/progress.ts:58` | Spoken sentence drops the best | ✅ Killed |
| M21 | `src/features/diary/components/exercise-progress-list.tsx:86` | No stacking with large text | ✅ Killed |

**Sensor depth**: 25 faults
**Sensor outcome**: 25 killed, 0 survived

Real tree after the sensor: `git status --porcelain` showed only `?? design/prototipos/`, as before.

---

## Still-valid behavior

| Behavior | Evidence | Status |
| -------- | -------- | ------ |
| DIARY-28 (count per training, now in the caption by CRG-21) | `P:91`, `P:165` | ✅ |
| DIARY-29, DIARY-30 | `P:191`, `P:199`, `P:209` | ✅ |
| DIARY-31, DIARY-34 | `P:218`, `P:238`, `P:246` | ✅ |
| DIARY-33, PROG-09 | `P:278` | ✅ |
| DIARY-36 | `P:298`, `P:312`, `P:320`, `tests/evolution/cargas-view.test.tsx:81` | ✅ |
| FREE-16 | `P:340` | ✅ |
| HARD-09 | `P:328`, `P:330` field and choice at 44 | ✅ |
| Large text | `E:187` | ✅ layout direction only |
| Bodyweight at both ends | `E:199`, `E:200` | ✅ |

`P` is `tests/diary/progression-list.test.tsx` and `E` is `tests/diary/exercise-progress-list.test.tsx`. The removed tests of PROG-01..06, 08 and 10 cover behavior the new spec replaces.

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code, surgical, no scope creep | ✅ |
| Matches patterns (tokens, `Sheet`, lucide) | ✅ |
| Spec-anchored outcome check | ✅ |
| Guidelines followed: `CLAUDE.md` | ✅ |

The single-training field is now a plain accessible `View`, so it is no longer announced as unavailable.

---

## Gate Check

- **Gate command**: `npm run typecheck`, `npm run lint`, `npx jest --maxWorkers=2`
- typecheck and lint: clean
- jest: 3886 passed, 0 failed, 216 suites
- **Test count before**: 3866 (`1d7bdd1`). **After**: 3886 (+20). No skips

---

## Requirement Traceability

Verified: CRG-01 to CRG-21. `spec.md` was not edited.

---

## Summary

**Overall**: ✅ Ready

**Open, not blocking**
- Spec precision: sort direction in "Caíram" (signed, as the prototype), formatting of the weight side in "Sem comparação", singular of the summary
- The goal of 6 exercises on the first 390x844 screen needs a device check
