# workout-table Validation

**Date**: 2026-12-10
**Spec**: `.specs/features/workout-table/spec.md`
**Diff range**: `2106b16^..d9f5f14` (2106b16, 7e98014, 1ec56a5, d9f5f14), verified in an isolated worktree at d9f5f14
**Verifier**: independent sub-agent (author != verifier)

**Verdict: PASS (round 2).** Round 1 found gaps in test strength only. Fixes F1 to F4 plus a one-set test were added, and the five surviving mutants (M17, M24, M25, M34, M43) were re-injected by the author in place and are now killed (each fails at least one test, files restored after each run). The Reps label was changed to "Repetições: N" (F6), the Série and Reps columns were widened (40 and 52 pt) and the scroll view adjusts for the keyboard (device ideas). Round 1 note: No product defect was found, and every AC has a test with a `file:line` citation. The discrimination sensor left 5 effective mutants alive (46 of 52 killed, plus 1 equivalent mutant). They are cheap test fixes (F1 to F4 below). After them, re-verify.

---

## Task Completion

| Task | Status | Notes |
| ---- | ------ | ----- |
| T1 Séries em linhas (2106b16) | Done | |
| T2 Descanso mm:ss e +15 s (7e98014) | Done | |
| T3 Vídeo no topo (1ec56a5) | Done | |
| T4 Documentação (d9f5f14) | Partial | CLAUDE.md updated. The spec's Requirement Traceability still says "Pending" for all 24 IDs. The table below is the proposed update, and spec.md was not touched by the Verifier |

---

## Gate Check

- **Gate command**: `npm run typecheck && npm run lint && npm test` (scratch worktree, node_modules symlinked)
- **Result**: typecheck 0 errors, lint clean, jest 177 suites, 3059 passed, 0 failed, 0 skipped
- **Test count before feature** (2106b16^): 3036. **After**: 3059. **Delta**: +23
- **Note**: the first jest run in a cold worktree failed 41 to 71 tests with `findByText` timeouts, on both the old and the new commit, and passed fully on the warm run (15 s). The cause is a cold transform cache and CPU load from another session, not the code
- **Test integrity**: `load-entry.test.tsx` (100 lines) and the `stepLoad` tests were removed together with the code they covered. The `stepLoad` tests fell with the removed `stepLoad` code and TRAIN-07 (+/-), which the spec replaces. No remaining assertion was weakened

---

## Spec-Anchored Acceptance Criteria

Paths are under `tests/training/` unless noted. Line numbers refer to d9f5f14.

| AC | Spec-defined outcome | `file:line` + assertion | Result |
| -- | -------------------- | ----------------------- | ------ |
| SETROW-01 | one row per `setCount`, header Série/Anterior/KG/Reps | `set-table.test.tsx:24-27` (4 header names with `includeHiddenElements`, 3 checkboxes, 3 `Carga da série`, 3 `Anterior: 30 kg`), `exercise-card.test.tsx:126-132`, `loads.test.ts:54-58` | PASS. Weak point: the header text is asserted, not its position above the rows (spec-precision gap, low) |
| SETROW-02 | no "+" or "−" | `exercise-card.test.tsx:153` `queryByLabelText(/aumentar\|diminuir/)` is null | PASS, but it only guards the old labels (`load-entry.tsx` used "aumentar/diminuir 2,5 kg"). The code is gone, so the risk is low |
| SETROW-03 | changes only that set; 0 to 999, one decimal, comma | `set-table.test.tsx:35-38` (`onLoadChange(1,'35')`), `:44` decimal-pad, `exercise-card.test.tsx:151`, `loads.test.ts:67-81` validateLoad, `draft-store.test.ts` setLoad (M46 killed) | PASS |
| SETROW-04 | "Série N: informe uma carga válida (0 a 999 kg)." under the table, field highlighted, no concluding | `set-table.test.tsx:52-55` (exact text for sets 2 and 3, danger border only on set 2), `exercise-card.test.tsx:230-234` (button disabled, `conclude` not called), draft-store `invalid` (M48 killed) | PASS for "Concluir exercício". **GAP**: "Salvar alteração" is not asserted disabled with an invalid load (M24 survived) |
| SETROW-05 | hint = nearest load typed above, else "Corpo", reader says what empty means | `set-table.test.tsx:69-70,76-77` (placeholder), `:167-168` (exact hints) | PASS |
| SETROW-06 | payload rules in Assumptions | `payload.test.ts:11-14` (equal gives single, no unit), `:16-18` (joined `30-32.5-32.5-32.5kg`), `:20-23` (`40` and `40-40-45-45kg`), `:25-27` (`0-10-10-10kg`), `:29-32` (empty gives `''`), `:38-40` (pyramid joins equal loads), `:42-45` and `:47-50` (sets and reps as before), `draft-store.test.ts:365` (queue body of an exercise with per-set loads) | PASS. M01 to M05 and M33 killed |
| SETROW-07 | fill from the record, else last session, split per set | `loads.test.ts:60-64` (`'30-32.5-32.5-32.5kg'` with 4 sets), `:45-47` (count mismatch gives empty), `draft-store.test.ts:98-111` (`['', '']`, `['60','60']`), `use-workout.test.tsx` (`['77','77','77']`) | PASS |
| SETROW-08 | "<n> kg" in Anterior, else "—" | `set-table.test.tsx:85-87` (`37,5 kg`, "—", label `sem registro`), `loads.test.ts:102-108` | PASS at SetTable level. **GAP**: nothing asserts that `ExerciseCard` passes `prefillLoads(last_session_weight)` to `previous` (M25 survived) |
| SETROW-09 | Reps read-only: pyramid step, else `planned_reps`, else "—" | `set-table.test.tsx:95` (`15 repetições`, `12`, `10`), `:101-102`, `:108` (`Sem repetições prescritas`), `loads.test.ts:83-91` | PASS for the accessibility label. **GAP**: the visible "—" glyph is not asserted (M43 survived: `?? '0'`) |
| SETROW-10 | tap toggles, vibrates, rest starts if not last | `set-table.test.tsx:116-118`, `exercise-card.test.tsx:177-193` (`01:00` after set 1, none after the last, none when unticking), `draft-store.test.ts:262` (haptic) | PASS. M32 killed |
| SETROW-11 | ticked: `success` border and filled mark. First open: `primary` border, thicker | `set-table.test.tsx:125-127` (`success`, `primary` with `borderWidth: 2`, `border`), `:133` (none highlighted when all are ticked), `set-check.test.tsx:23-33` (fill is `success`). M30 and M31 killed | PASS |
| SETROW-12 | one stored load in a non-pyramid shows in every row | `draft-store.test.ts:234-250` (`['70','70']`). M06 and M07 killed | PASS |
| SETROW-13 | from `largeText`, stacked block with the labels written out | `set-table.test.tsx:143-152` (scale 2: `Série 1`, `Anterior: 30 kg`, `Reps: 12`, 3 `KG`) | PASS for scale 2. **GAP**: the boundary (1.5, M17 survived) is not tested, and "the header is gone in large text" does not discriminate (M34 survived), because `queryByText` ignores hidden elements by default |
| SETROW-14 | field "Carga da série N (kg)", tick "Série N" with state, Anterior and Reps read with the column name | `set-table.test.tsx:160-161` (≥44), `:167-168`, `set-check.test.tsx:11-21` (state). M35 and M37 killed | PASS with a deviation: Reps is read as "12 repetições", not "Reps ..." (the column name appears only in the large-text layout, "Reps: 12"). Spec-precision gap: the spec says "com o nome da coluna" |
| SETROW-20 | video area (16:9, play, "Ver vídeo") is the first element | `exercise-card.test.tsx:431-439` (position before the heading, text "Ver vídeo"), `:441-445` (`aspectRatio: 16/9`). M19 and M49 killed | PASS |
| SETROW-21 | YouTube plays in the area | `exercise-card.test.tsx:462-470` (1 player, "Fechar vídeo"), `:472-481` | PASS |
| SETROW-22 | other `https` shows "Abrir vídeo" and opens in the system browser | `exercise-card.test.tsx:447-452`, `video-links.test.tsx:30` (`openBrowserAsync`). M51 killed | PASS |
| SETROW-23 | no valid video, no space | `exercise-card.test.tsx:454-460`, `video-links.test.tsx` "renders nothing" (M20 killed) | PASS. The text is asserted absent, not the lack of a reserved container |
| SETROW-30 | "Descanso", `mm:ss`, "+15 s" and "Pular" | `rest-timer.test.tsx:15-22` (`01:12`), `rest.test.ts:26-42`, `exercise-card.test.tsx:182` (`01:00`). M41 killed | PASS |
| SETROW-31 | +15 s up to 10 min left, no restart, no repeated start announcement | `use-rest-timer.test.tsx:56-65` (50 s), `:67-76` (no-op idle and finished), `:78-86` (600), `rest-timer.test.tsx:68-72` (disabled at 600), `:80-89` (announcements `[['Descanso de 60 segundos.'], ['Mais 15 segundos.']]`). M10 to M16 killed | PASS |
| SETROW-32 | "Pular" ends it without vibrating | `rest-timer.test.tsx:48-55`, `use-rest-timer.test.tsx:231-242` (M42 killed) | PASS |
| SETROW-33 | "Descanso concluído" and one vibration | `rest-timer.test.tsx:93-99`, `use-rest-timer.test.tsx:142-153`, `:88-99` (vibrates once at the new end after +15 s) | PASS |
| SETROW-34 | time read in words, no per-second announcements | `rest-timer.test.tsx:24-27` (`Descanso: 1 minuto e 12 segundos`), `rest.test.ts:26-42`, `rest-timer.test.tsx:116-125` (2 announcements, no live region) | PASS |
| SETROW-35 | no rest when the option is off or the time is missing | `exercise-card.test.tsx:213-221` (CONF-06), `:204-209`, `rest-timer.test.tsx:38-44` | PASS |

**Edge cases (spec)**

| Edge case | Evidence | Result |
| --------- | -------- | ------ |
| "Salvar alteração" after changing one row | `exercise-card.test.tsx:339-348` (mocked draft), `draft-store.test.ts:414-422` (`dirty` true after `setLoad`, M47 killed, on a pyramid exercise) | PASS. The non-pyramid case is not exercised through the store (same code path, low risk) |
| first row empty, a lower row has a load: `0` | `payload.test.ts:25-27` | PASS |
| a single set | `loads.test.ts` setCount `planned_sets` null or 0 gives 1 | **GAP**: no render test of one row without the hint of the row above |
| different load count | `loads.test.ts:45-47` | PASS |
| 10 minutes left disables "+15 s" | `rest-timer.test.tsx:68-72` | PASS |
| leaving with the rest counting (TRAIN-49/50) | `use-rest-timer.test.tsx` focus and 2 s tests unchanged | PASS |
| Anterior does not split: "Última sessão" text stays | `exercise-card.test.tsx:94` | PASS |

**Spec-anchored status**: 24/24 ACs have evidence. Spec-precision gaps flagged: SETROW-14 (Reps wording), SETROW-20 ("uma área" with several valid videos, see UX ideas), SETROW-01 (header position).

---

## Discrimination Sensor

Depth: lightweight, widened to 52 mutants. The scratch was `/tmp/claude-1000/s/114148878464/scratchpad/wt-wt`, and every mutation was reverted after each run. The scratch `git status` stayed clean.

| # | File | Mutation | Killed? |
| - | ---- | -------- | ------- |
| M01 | `domain/loads.ts` | `resolveLoads` without carry-forward | Killed (3) |
| M02 | `domain/payload.ts` | always joined | Killed (3) |
| M03 | `domain/payload.ts` | pyramid collapses equal loads | Killed (1) |
| M04 | `domain/payload.ts` | bodyweight `0` becomes empty | Killed (1) |
| M05 | `domain/payload.ts` | no resolve | Killed (2) |
| M06 | `draft-store.ts` | `restoredLoads` also expands a pyramid | Killed (1, indirect: wrong-shape test) |
| M07 | `draft-store.ts` | `restoredLoads` never expands | Killed (2) |
| M08 | `domain/loads.ts` | `repsOfSet` pyramid index shifted | Killed (2) |
| M09 | `domain/loads.ts` | `repsOfSet` non-pyramid returns null | Killed (3) |
| M10 | `use-rest-timer.ts` | extend cap ignored | Killed (1) |
| M11 | `use-rest-timer.ts` | extend works when finished | Killed (1) |
| M12 | `domain/rest.ts` | extra 10 s | Killed (6) |
| M13 | `domain/rest.ts` | cap 900 | Killed (2) |
| M14 | `rest-timer.tsx` | disabled at `>` | Killed (1) |
| M15 | `rest-timer.tsx` | extend announces the start text | Killed (1) |
| M16 | `rest-timer.tsx` | extend never announced | Killed (1) |
| **M17** | `set-table.tsx` | large text threshold `>` instead of `>=` | **Survived** |
| M18 | `set-table.tsx` | large layout never | Killed (1) |
| M19 | `exercise-card.tsx` | video moved after the title | Killed (22) |
| M20 | `video-links.tsx` | box without a valid video | Killed (1) |
| M21 | `set-table.tsx` | message with the wrong set number | Killed (2) |
| M22 | `set-table.tsx` | message only for the first invalid set | Killed (1) |
| M23 | `exercise-card.tsx` | "Concluir" not blocked | Killed (2) |
| **M24** | `exercise-card.tsx` | "Salvar alteração" not blocked by an invalid load | **Survived** |
| **M25** | `exercise-card.tsx` | `previous` always empty | **Survived** |
| M26 | `set-table.tsx` | invalid field not highlighted | Killed (1) |
| M27 | `set-table.tsx` | hint not the nearest load above | Killed (1) |
| M28 | `set-table.tsx` | first-row hint not "Corpo" | Killed (1) |
| M29 | `set-table.tsx` | first-row hint equals the others | Killed (1) |
| M30 | `set-table.tsx` | ticked row without `success` border | Killed (1) |
| M31 | `set-table.tsx` | first open row not thicker | Killed (1) |
| M32 | `exercise-card.tsx` | rest after the last set | Killed (1) |
| M33 | `domain/payload.ts` | `sets_completed` ignores the checks | Killed (2) |
| **M34** | `set-table.tsx` | header shown also in large text | **Survived** |
| M35 | `set-table.tsx` | field label changed | Killed (16) |
| M36 | `set-table.tsx` | Reps label without "repetições" | Killed (2) |
| M37 | `set-check.tsx` | state not exposed | Killed (2) |
| M38 | `set-table.tsx` | `accessible={false}` on Reps | Survived. **Equivalent or ineffective mutant**, not counted as a gap |
| M39 | `domain/loads.ts` | `loadText` keeps the dot | Killed (2) |
| M40 | `domain/rest.ts` | `spokenTime` plural | Killed (2) |
| M41 | `domain/rest.ts` | `formatClock` without padding | Killed (10) |
| M42 | `use-rest-timer.ts` | `skip` leaves a running end | Killed (1) |
| **M43** | `set-table.tsx` | Reps glyph without prescription shows `0` | **Survived** |
| M44 | `set-check.tsx` | tick target 30 | Killed (2) |
| M45 | `set-table.tsx` | field target 30 | Killed (1) |
| M46 | `draft-store.ts` | `setLoad` changes every row | Killed (3) |
| M47 | `draft-store.ts` | `dirty` not set | Killed (2) |
| M48 | `draft-store.ts` | conclude sends unvalidated loads | Killed (1) |
| M49 | `video-links.tsx` | aspect 4:3 | Killed (1) |
| M50 | `video-links.tsx` | label always "Ver vídeo" | Killed (12) |
| M51 | `video-links.tsx` | non-YouTube opens in the area | Killed (4) |
| M52 | `domain/loads.ts` | `loadEntryCount` is 1 for a non-pyramid | Killed (14) |

**Result**: round 1: 46 of 52 killed, 5 effective survivors (M17, M24, M25, M34, M43), 1 equivalent (M38). Round 2: all five killed after F1 to F4. **PASS**.

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code | OK. `loadEntryCount` is now just `setCount` (an alias kept for `prefillLoads` and the store, acceptable) |
| Surgical changes | OK (training feature, tests, CLAUDE.md only) |
| No scope creep | OK |
| Matches patterns | OK (tokens, `useFontScale`, `minTouch`, `StatusMessage`-style announcements) |
| Tokens only, no hex | OK. `exercise-card.test.tsx:529` and `rest-timer.test.tsx:681` guard it. `set-table.tsx`, `set-check.tsx` and `video-links.tsx` have no hex, but no test guards them (low) |
| Spec-anchored outcome check | OK, with 3 precision gaps |
| Queued outbox unaffected | OK. The payload shape (`ExecutionPayload`) is unchanged, old queue items carry their ready body |
| Every test maps to a spec ID | OK |
| Guidelines | CLAUDE.md "Implementation principles" followed |

**Contrast** (computed from `src/theme/tokens.ts`; `tests/ui/contrast.test.ts` covers text and the marks on `surface` and `background`):

| Pair | Light | Dark | Asserted by a test? |
| ---- | ----- | ---- | ------------------- |
| `success` border on `surfaceMuted` (ticked row) | 4.58 | 6.87 | No (low risk, it passes) |
| `primary` icon "play" on `surfaceMuted` (video area) | about 4.7 | about 4.1 | No (passes 3:1) |
| `primary` border (first open row) on `surface` | 5.17 | 4.71 | Yes |
| `danger` text and border on `surface` | 4.83 | 4.61 | Yes |
| `borderStrong` (field outline) on `surface` | 4.76 | 3.64 | Yes |
| placeholder `textMuted` on `surface` | 5.43 | 6.76 | Yes |

---

## Edge Cases and Bug Review

- Pyramid with a stored draft of 1 load: `restoredLoads` returns null and falls back to the server prefill. No loss of a draft that could exist (a pyramid draft always had N loads). OK
- `planned_sets` null: 1 row, first-row hint "Corpo". OK
- `last_session_weight` shapes: `'40kg'` repeats, `'a-b-ckg'` splits, a count mismatch gives all "—". A non-numeric text (for example a word) would be repeated and shown as "<text> kg" (pre-existing prefill behavior, low)
- Invalid load blocks "Concluir" in the card and in the store (`reason: 'invalid'`). Because the store also refuses it, M24 is not a data risk, only an untested promise of SETROW-04
- The hint of an empty row takes the nearest non-empty text above, even if that text is invalid (for example "abc"). Cosmetic, the invalid text is also flagged
- "Mais 15 segundos." is also announced when the cap lets fewer than 15 s through (for example 599 s to 600 s). Cosmetic
- `extending.current` stays true if `extend` is a no-op until the next tick (reset in the same effect). No observable effect
- Real tree edited by another session meanwhile: not related to this feature

---

## Fix Plans

| # | Priority | Fix task | Where |
| - | -------- | -------- | ----- |
| F1 | Minor | Assert "Salvar alteração" disabled with an invalid load (M24) | `tests/training/exercise-card.test.tsx` |
| F2 | Minor | Assert in `ExerciseCard` that "Anterior" shows `37,5 kg` from `last_session_weight` (and "—" when none) (M25) | `tests/training/exercise-card.test.tsx` |
| F3 | Minor | Large text: query the header with `includeHiddenElements` and assert it is absent, and test the boundary (scale 1.5 stacks, 1.49 does not) (M34, M17) | `tests/training/set-table.test.tsx` |
| F4 | Minor | Assert the visible "—" in Reps (and `getAllByText('—')`) when there is no prescription (M43) | `tests/training/set-table.test.tsx` |
| F5 | Low | Add a render test for a one-set exercise (one row, "Corpo") | `tests/training/set-table.test.tsx` |
| F6 | Low | Decide the Reps wording: read it as "Reps 12" or amend SETROW-14 to "12 repetições" | spec or `set-table.tsx` |

---

## Requirement Traceability Update (proposed, spec.md not edited)

| Requirement | Previous | New |
| ----------- | -------- | --- |
| SETROW-01 to 03, 05 to 07, 10 to 12, 20 to 23, 30 to 35 | Pending | Verified |
| SETROW-04, 08, 09, 13 | Pending | Verified, test strengthening open (F1 to F4) |
| SETROW-14 | Pending | Verified with a wording deviation (F6) |

---

## UX Improvement Ideas (not defects)

1. **Keyboard on iOS**: the load fields now sit lower in the card (video area, title and status come first) and `training/[date]` has `keyboardShouldPersistTaps` but no keyboard avoidance (`automaticallyAdjustKeyboardInsets`). The `decimal-pad` has no "Done" key on iOS. Test on a device and consider an input accessory or `automaticallyAdjustKeyboardInsets`.
2. **Column widths unverified on a device**: the "Série" column is 28 pt wide and its 13 pt header is about 30 pt wide, so it may wrap or clip. The Reps column is a fixed 40 pt, so a prescription such as "12 a 15" or "até a falha" will wrap. Between font scales 1.0 and 1.5 nothing adapts. Check on a 360 dp Android and a small iPhone, and consider `minWidth` plus `flexShrink`.
3. **Empty tick shows a muted check mark**: for some users a gray check can read as "done". A ring without the mark, or the mark only on a ticked row, tells the states apart by shape and not only by fill (HIG and WCAG 1.4.1).
4. **Several valid videos** stack several 16:9 areas above the exercise. The spec says "uma área". Consider only the first area plus a "Mais vídeos" link.
5. In large text, the "KG" label and the separate "Série N" header are read as extra reader stops next to the field label, which is already complete. They could be hidden from the reader.
6. The rest box sits below the table, so with 5 or more sets it may be off screen after ticking a set. Consider a sticky bar, or scrolling to it.
7. "Mais 15 segundos." could say the real amount added when the 10 min cap trims it.

---

## Summary

**Overall**: Issues (test strength), not a product defect.

**Spec-anchored check**: 24/24 ACs have evidence, 3 spec-precision gaps flagged
**Sensor**: 46/52 killed, 5 effective survivors, 1 equivalent
**Gate**: 3059 passed, 0 failed, typecheck and lint clean

**What works**: the payload rules (carry-forward, equal or joined, `0` for bodyweight), the stored-draft expansion (non-pyramid only), the rest extension (cap, no-op, announcements), the video order and absence, the accessibility labels and touch targets.

**Next steps**: do F1 to F4 (tests only), re-run the gate, re-verify, then update the spec traceability.
