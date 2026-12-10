# set-layout Validation

**Date**: 2026-12-10
**Spec**: `.specs/features/set-layout/spec.md`
**Diff range**: `db73001..5e4ccbb` (4a900e3, ad6e644, 5e4ccbb), verified in an isolated git worktree at HEAD
**Verifier**: independent sub-agent (author != verifier)

**Result**: PASS (round 1). Every SETLAY requirement has a test with a `file:line` citation and no product defect was found. The sensor left 6 effective mutants alive (39 of 47 killed, 2 equivalent), all in layout geometry, a nearest-load hint and colour of the number. They are cheap test fixes (F1 to F4 below) and should be done before the feature is called closed.

---

## Task Completion

| Task | Status | Notes |
| ---- | ------ | ----- |
| T1 Normal layout without Reps and without "Obs:" | Done | commit 4a900e3, `repsOfSet` and its test removed (no other user) |
| T2 Pyramid layout | Done | commit ad6e644, `PyramidSets` and `SetNumber` added, `INVALID_LOAD_MESSAGE` shared |
| T3 Documentation | Done | commit 5e4ccbb, CLAUDE.md bullet and traceability updated |

---

## Spec-Anchored Acceptance Criteria

Tests: `P` = `tests/training/pyramid-sets.test.tsx`, `S` = `tests/training/set-table.test.tsx`, `D` = `tests/training/details.test.ts`, `E` = `tests/training/exercise-card.test.tsx`.

| ID | Spec-defined outcome | `file:line` + assertion | Result |
| -- | -------------------- | ----------------------- | ------ |
| SETLAY-01 | Rows with Série, Anterior, KG and a tick under a header with those names, no "Reps" | `S:24` `queryByText('Reps', {includeHiddenElements})` is null, `S:25` the three names found, `S:26-28` 3 checkboxes, 3 fields, 3 "Anterior: 30 kg". `S:93-98` no "Repetições" label for `'12'`, `'10 a 12'`, null | PASS (header "four names" is three texts plus the empty tick column, fine) |
| SETLAY-02 | From `largeText`, each set stacks "Série N", "Anterior", "KG" and never "Reps" | `S:135-141` at scale 2: "Série 1", "Anterior: 30 kg", 2x "Anterior: sem registro", `queryByText(/^Reps/)` null, 3x "KG", no bare "Série". `S:144-154` boundary 1.49 vs 1.5 | PASS |
| SETLAY-10 | One field per set in order labelled "Carga da repetição N (kg)", "Anterior: <carga>" or "Anterior: —" to the right of the label, no column header | `P:41-46` four labels in order, `P:47-50` "Carga da repetição 3 (kg)", "Anterior: 15 kg", "Anterior: —", `P:51-53` no "Série" header, no "KG", no "Carga da série". Count with 2 values `P:56-61` | PASS for text. Spec-precision gap: "to the right of the label" is not asserted (mutants 47 and 49 survive) |
| SETLAY-11 | Row of buttons 1..N, one per set, centered, wraps | `P:76-77` labels "Série 1..4" and digits 1..4, `P:78-79` `toMatchObject({flexDirection:'row', flexWrap:'wrap', justifyContent:'center'})`, `P:150-157` wrap kept at scale 2 | PASS |
| SETLAY-12 | Tap on button N toggles set N (TRAIN-09, TRAIN-45: tick, vibration, rest) | `P:80-83` press "Série 3" gives `onToggle(2)` once. Card level with a normal exercise only (`E:221-228` rest) | PASS for the index. Spec-precision gap: no pyramid card test shows tick, vibration or rest through the new button |
| SETLAY-13 | Done button filled `success`, number visible, tick on the corner, field stays editable | `P:99-105` state checked, `backgroundColor` equals `palette.light.success` (open: `surface`), `getByText('1')`, `ticks()` is 2, field `editable` not false | PASS. Spec-precision gaps: "number visible" asserts only presence (mutant 43 survives), "corner" is not asserted (mutant 48 survives) |
| SETLAY-14 | Empty field hints nearest typed load above, else "Corpo", with the SETROW-05 reading hint | `P:113-117` placeholders "Corpo", "Corpo", "30" and both hints | PASS for the stated cases. Gap: "nearest" is not discriminated, only one typed load exists above (mutant 23 survives, same in the normal table, mutant 46) |
| SETLAY-15 | "Repetição N: informe uma carga válida (0 a 999 kg).", field highlighted, exercise cannot be concluded | `P:125-126` exact texts for 2 and 4, `P:127` none for 1 and 3, `P:128-129` danger border only on field 2. Blocking: `E:290-294` pyramid with `1000` disables "Concluir exercício" | PASS |
| SETLAY-16 | Field label "Carga da repetição N (kg)", button "Série N" with checked state, first open field has a thick `primary` border | `P:41-46` field labels, `P:76` and `P:99-100` button labels and state, `P:137-140` `{borderColor: primary, borderWidth: 2}` on field 2 and width 1 on 1 and 3, `P:146` none when all done | PASS |
| SETLAY-17 | Load, draft and send of the pyramid as in workout-table | `E:142-150` and `E:152-161` card shows N fields and `setLoad(1,'22')`, `tests/training/payload.test.ts:7-9` pyramid sends `40-42.5-45kg`, `tests/training/loads.test.ts:18-21` count is the number of values | PASS by reuse. Spec-precision gap: no card test types in a pyramid field, ticks and concludes to the payload, so the wiring of the new component to `toggleSet` and the send is covered only by parts |
| SETLAY-20 | "Obs:" dropped at the start of a segment, others as sent | `D:6-8` exact string `Series: 4 | Reps: 12-10-10-8 | Descanso: 60s | Referencia ciclo anterior: 45kg`, `E:97-102` the card shows it and `queryByText(/Obs/)` is null | PASS |
| SETLAY-21 | Rest read from the original text | `D:33` `parseRestSeconds('Series: 3 | 90seg | Obs: leve')` is 90, `E:232-238` card shows `01:30` | PASS, but not discriminating: with today's `describeDetails` reading the cleaned text gives the same result (mutant 37 is equivalent). Cannot be tested without a case where stripping changes the match |
| Edge: "Obs:" mid-sentence kept | `D:14` `Cuidado, Obs: do professor` unchanged | PASS |
| Edge: only "Obs: texto" | `D:18` gives `texto` | PASS |
| Edge: pyramid with 1 or 2 values | `P:57` (2 values with `planned_sets: 9` gives 2 fields and 2 buttons). One value is not a pyramid by `isPyramid` (`tests/training/loads.test.ts:5-13`) | PASS |
| Edge: buttons wrap with `minTouch` | `P:89` `minWidth >= 44` on each button, `P:79` wrap | PASS |
| Edge: pyramid in large text keeps fields stacked at full width | `P:151-157` only counts fields and checks `flexWrap` at scale 2, nothing on width | Spec-precision gap (the layout is a column by construction, so low risk) |

**Status**: all 12 requirement IDs have evidence, 8 spec-precision gaps flagged (SETLAY-10 position, SETLAY-12 card level, SETLAY-13 visibility and corner, SETLAY-14 nearest, SETLAY-17 end to end, SETLAY-21 equivalence, large-text width).

---

## Discrimination Sensor

Scratch git worktree at HEAD (node_modules symlinked), one mutant at a time, tests run: pyramid-sets, set-table, details, exercise-card, loads, payload, set-check (146 tests). The file was restored after each run. Mutants 23 and 38 were first mis-written (a syntax error and an equivalent edit) and rerun in a corrected form, the table shows the corrected result.

| # | File | Description | Killed? |
| - | ---- | ----------- | ------- |
| 1 | `set-table.tsx` | `isPyramid` branch inverted | Killed (32 tests) |
| 2 | `set-table.tsx` | "Reps" header column back | Killed |
| 3 | `set-table.tsx` | header "KG" becomes "Kg" | Killed |
| 4 | `set-table.tsx` | "Reps" text back in the large-text block | Killed |
| 5 | `set-table.tsx` | "Anterior" value dropped (normal) | Killed |
| 6 | `set-table.tsx` | first-row placeholder "Corpo" becomes "0" | Killed |
| 7 | `set-table.tsx` | error number off by one | Killed |
| 8 | `set-table.tsx` | invalid load not highlighted | Killed |
| 9 | `set-table.tsx` | first-open border width 2 becomes 1 | Killed |
| 10 | `set-table.tsx` | first-open index inverted | Killed |
| 11 | `set-table.tsx` | large-text boundary `>=` becomes `>` | Killed |
| 12 | `pyramid-sets.tsx` | visible label "repetição" becomes "série" | Killed |
| 13 | `pyramid-sets.tsx` | field accessibility label wrong | Killed |
| 14 | `pyramid-sets.tsx` | "Anterior: —" becomes "Anterior: 0" | Killed |
| 15 | `pyramid-sets.tsx` | no centering | Killed |
| 16 | `pyramid-sets.tsx` | no wrap | Killed |
| 17 | `pyramid-sets.tsx` | button index off by one | Killed |
| 18 | `pyramid-sets.tsx` | error number off by one | Killed |
| 19 | `pyramid-sets.tsx` | invalid field not highlighted | Killed |
| 20 | `pyramid-sets.tsx` | first-open border not `primary` | Killed |
| 21 | `pyramid-sets.tsx` | first-open border not thicker | Killed |
| 22 | `pyramid-sets.tsx` | first-field placeholder empty | Killed |
| 23 | `pyramid-sets.tsx` | hint is the farthest typed load above (no `.reverse()`) | Survived, fix F1 |
| 24 | `pyramid-sets.tsx` | no first-open highlight | Killed |
| 25 | `set-number.tsx` | done button not filled with `success` | Killed |
| 26 | `set-number.tsx` | done button without the tick badge | Killed |
| 27 | `set-number.tsx` | number hidden when done | Killed |
| 28 | `set-number.tsx` | accessibility state always unchecked | Killed |
| 29 | `set-number.tsx` | accessibility label "Série N" off by one | Killed |
| 30 | `set-number.tsx` | button 30 pt instead of `minTouch` | Killed |
| 31 | `set-number.tsx` | done border not `success` (same colour as the fill) | Survived, equivalent (visually identical) |
| 32 | `details.ts` | "Obs:" match case sensitive | Killed |
| 33 | `details.ts` | empty segment kept | Killed |
| 34 | `details.ts` | "Obs:" removed anywhere (no `^`) | Killed |
| 35 | `details.ts` | separator `" | "` becomes `"|"` | Killed |
| 36 | `details.ts` | space after the label kept | Killed |
| 37 | `exercise-card.tsx` | rest read from the cleaned text | Survived, equivalent (cleaning never changes the `Nseg` match) |
| 38 | `exercise-card.tsx` | card shows the raw details with "Obs:" | Killed |
| 39 | `loads.ts` | pyramid count from `planned_sets` instead of the values | Killed |
| 40 | `pyramid-sets.tsx` | only 2 numbered buttons drawn | Killed |
| 42 | `set-number.tsx` | tap does nothing | Killed |
| 43 | `set-number.tsx` | number in the `success` colour on a `success` fill (invisible) | Survived, fix F3 |
| 44 | `set-table.tsx` | pyramid given only the first load | Killed |
| 46 | `set-table.tsx` | normal table hint is the farthest typed load above | Survived, fix F1 |
| 47 | `pyramid-sets.tsx` | "Anterior" not pushed to the right (`flex-start`) | Survived, fix F2 |
| 48 | `set-number.tsx` | tick badge not absolute, so not on the corner | Survived, fix F4 |
| 49 | `pyramid-sets.tsx` | "Anterior" under the label (column) | Survived, fix F2 |

**Sensor depth**: lightweight, widened to 47 mutants
**Result**: 39 of 47 killed, 2 equivalent, 6 effective survivors (23, 43, 46, 47, 48, 49). Product behavior is right, the survivors are test strength only.

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code | Yes, `PyramidSets` and `SetNumber` are single-purpose, dead `repsOfSet` was removed |
| Surgical changes | Yes, 3 source files plus 2 new components, `loads.ts` gains `INVALID_LOAD_MESSAGE` shared by both layouts |
| No scope creep | One addition outside the spec: the hint "Toque no número ao terminar a série" under the pyramid (`pyramid-sets.tsx`), no AC and no test. Plain words and helps a lay user, but should be logged in the spec |
| Matches patterns | Yes, tokens only (`P:159-165` guards hex colours), `minTouch`, `useFontScale`, same a11y style as `SetCheck` |
| Spec-anchored outcome check | Yes for text, state and values. Weak for geometry (see gaps) |
| Per-layer coverage | Domain: `details.ts` branches all covered (`D:5-35`). Components: text, a11y and taps per ID |
| Every test maps to a requirement | Yes. `P:159` (tokens) and the large-text test `P:150` map to HARD rules and the large-text edge case |
| Guidelines followed | CLAUDE.md (tokens, punctuation, `largeText`, `minTouch`), no semicolons between sentences in the new copy |

---

## Edge Cases

- [x] "Obs:" in the middle of a sentence stays (`D:14`)
- [x] Only "Obs: texto" gives `texto` (`D:18`), an empty observation leaves no dangling separator (`D:22-23`)
- [x] Pyramid with 2 values gives 2 fields and 2 buttons (`P:57`)
- [x] Wrap with `minTouch` buttons (`P:79`, `P:89`)
- [ ] Pyramid in large text with fields at full width: only the count is asserted (`P:155`)

---

## Gate Check

- **Gate command**: `npm run typecheck && npm run lint && npm test` (run in the scratch worktree at HEAD)
- **Result**: exit 0, typecheck and lint clean, 180 suites and 3059 tests passed, 0 failed, 0 skipped
- **Test count before feature** (db73001): 3039 in 178 suites
- **Test count after feature**: 3059 in 180 suites
- **Delta**: +20 tests (the removed `repsOfSet` test is counted). Test integrity: no assertion weakened, the old "Reps" assertions were replaced by their negation
- **Flake note**: the first full run on db73001 showed 2 failing tests, two reruns were green (timing under load, not related to this feature)

---

## Fix Plans

### F1: Test "nearest typed load above" (SETLAY-14 and SETROW-05) - Minor

- **Root cause**: both tests have only one typed load above the empty field, so `.reverse()` can be dropped
- **Fix task**: add a case with two typed loads above, for example `['20', '30', '', '']` expecting placeholder `30` on field 4, in `tests/training/pyramid-sets.test.tsx` and `tests/training/set-table.test.tsx`
- **Done when**: mutants 23 and 46 are killed

### F2: Assert "Anterior" is on the same row, to the right of the label (SETLAY-10) - Minor

- **Fix task**: assert the label row style (`flexDirection: 'row'`, `justifyContent: 'space-between'`) through a `testID` on the row, in `pyramid-sets.test.tsx`
- **Done when**: mutants 47 and 49 are killed

### F3: Assert the number stays readable on the green button (SETLAY-13) - Minor

- **Fix task**: assert the number's text colour is `palette.light.onPrimary` and differs from `success`, and add the contrast pair to `tests/ui/contrast.test.ts` if absent
- **Done when**: mutant 43 is killed

### F4: Assert the tick sits on the corner (SETLAY-13) - Minor

- **Fix task**: find the badge by `testID` and assert `position: 'absolute'`, `top < 0`, `right < 0`
- **Done when**: mutant 48 is killed

### F5: Card level pyramid flow (SETLAY-12, SETLAY-17) - Minor

- **Fix task**: in `exercise-card.test.tsx`, render the pyramid with the rest timer on, press "Série 1" and expect `toggleSet(0)` and the countdown from details
- **Done when**: the test fails if `SetNumber` is detached from `toggleSet`

---

## Requirement Traceability Update

| Requirement | Previous Status | New Status |
| ----------- | --------------- | ---------- |
| SETLAY-01, 02, 10 to 17, 20, 21 | Implemented | Verified (test-strength gaps F1 to F5 open, no product defect) |

---

## UX and Device Ideas Not Covered (not defects)

- Keyboard on iOS: `decimal-pad` has no return key, so a student cannot dismiss it from the field. With the pyramid's four tall fields followed by the buttons, the keyboard can hide the buttons. Check scroll into view on a real iPhone, and consider `InputAccessoryView` with "Ok" or a tap outside to dismiss.
- Large text on a device: label row wraps the "Anterior" under the label at 200 percent. Check that the first field and the buttons are still reachable without much scrolling on a small phone.
- Tick badge at `top: -7, right: -7` overflows its 44 pt button. It is clipped if a parent sets `overflow: hidden` (the card and the swipe pages should be checked on Android and iOS), and the 18 pt badge is not a separate touch target, which is right. Verify on a device with the first and last buttons of the row at the screen edge.
- Screen reader order: fields first, then the numbered buttons. A student on VoiceOver or TalkBack hears all four fields before any button, so the pairing of "Carga da repetição 2" with "Série 2" is by number only. Consider announcing the tick result ("Série 2 concluída") and check the focus order on a device.
- The hint "Toque no número ao terminar a série" is plain copy but is not in the spec, log it in the spec assumptions.
- The numbers only say "Série N" to the reader while the fields say "repetição N", two words for the same step. A lay user may not link them. Consider one word.
- Reduced motion and dark mode were not exercised for the done state (`success` fill with `onPrimary` number), the contrast test should list this pair.

---

## Summary

**Overall**: Ready, with 5 cheap test-strength fixes recommended

**Spec-anchored check**: 12 of 12 IDs have evidence, 8 spec-precision gaps flagged
**Sensor**: 39 of 47 killed, 2 equivalent, 6 effective survivors (F1 to F4)
**Gate**: 3059 passed, 0 failed (180 suites)

**What works**: normal table without "Reps" in both sizes, pyramid list with labelled fields, centered wrapping numbered buttons, done state with fill and tick, validation messages with the right number, first-open highlight, "Obs:" stripped at segment start only with the rest still read from the original, 40+ behavior mutants killed.

**Issues found**: no product defect. Test strength gaps on geometry (Anterior position, tick corner), colour of the number, nearest-load hint, card-level pyramid flow.

**Next steps**: do F1 to F5, rerun the five surviving mutants (23, 43, 46, 47, 48, 49), and log the extra hint copy in the spec.

## Round 2 (author)

Gaps 1 to 4 and 7 were closed with tests and a spec line (the hint above the buttons). The author re-injected the surviving mutants of the placeholder (both layouts), the position of "Anterior", the number color on a concluded button and the tick corner, and each one now fails a test. The wide-field check under large text (gap 5) and the equivalent SETLAY-21 mutant stay as accepted residuals.
