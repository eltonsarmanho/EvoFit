# partial-finish Validation

> Depois desta verificação, em 2026-12-21, a barra "Desfazer" foi removida a pedido do responsável. NEXT-04 e NEXT-05 mudaram em `spec.md`, e o que este relatório diz sobre a barra é histórico.

**Date**: 2026-12-20
**Spec**: `.specs/features/partial-finish/spec.md`
**Diff range**: uncommitted work (`git diff HEAD` plus untracked files), app and backend repositories
**Verifier**: independent sub-agent (author ≠ verifier)
**Round**: 3 of 3 (re-verification after the fixes of round 2)
**Verdict**: PASS, with one test-only fix task (below)

Backend paths below start with `backend:` (the private repository).

---

## Task Completion

| Task | Status | Notes |
| ---- | ------ | ----- |
| T1 to T27 | Done | T6 and T23, partial in round 1, are now covered |

---

## Spec-Anchored Acceptance Criteria

### Ending with pending exercises

| AC | `file:line` and assertion | Result |
| -- | ------------------------- | ------ |
| PART-01 summary is the last page | `tests/routes/training-route.test.tsx:283` `getAllByText('Resumo do treino')` after the last card | PASS |
| PART-02 counters, lists, ticks, "Abrir" | `tests/training/workout-summary.test.tsx:29` `getByLabelText('Pendentes: 2')`, `'3 de 4 séries marcadas'` | PASS |
| PART-03 "Abrir" goes to the card | `workout-summary.test.tsx:39` `onOpen(3)`, `training-route.test.tsx:732` `'Exercício 3 de 3'` | PASS |
| PART-04 highlighted button and phrase | `workout-summary.test.tsx:68` | PASS |
| PART-05 confirmation texts and buttons | `workout-summary.test.tsx:75` exact title, text, `['Voltar','Encerrar treino']` | PASS |
| PART-06 one skipped record each, final phrase | `tests/training/draft-store.test.ts:1062`, `training-route.test.tsx:732` `'2 exercícios ficaram como não feitos.'` | PASS |
| PART-07 "Voltar" writes nothing | `workout-summary.test.tsx:75` `buttons[0].onPress` undefined | PASS |
| PART-08 "Concluir treino" and old confirmation | `workout-summary.test.tsx:115`, `training-route.test.tsx:710` | PASS |
| PART-09 last conclusion is held | `draft-store.test.ts:1100` `getOutboxItem(...3)).toBeNull()`, `:1226` still held after leaving, sent with `sets_completed: 2`, `training-route.test.tsx:886`, `draft-store.test.ts:1376` and `tests/training/sign-out.test.ts:151` not held again | PASS |
| PART-10 no "Desmarcar", "Não feito" badge | `tests/training/exercise-card.test.tsx:453`, `draft-store.test.ts:1264` `held` null once the server has the record, `:1313` an unmarked skip takes ticks and is sent as done with them | PASS |
| PART-11 offline stays queued, "Pendente de envio" | `training-route.test.tsx:732` `getByText('Pendente de envio')` | PASS |
| PART-12 end of workout feedback and choice | `workout-summary.test.tsx:47`, `:58` | PASS |

### Server

| AC | `file:line` and assertion | Result |
| -- | ------------------------- | ------ |
| SRV-01 fields | `backend:tests/exercise_history/test_skipped_exercise.py:60` `(row.status, row.skip_reason) == ('skipped','pain')` | PASS |
| SRV-02 no status is done | `test_skipped_exercise.py:55` | PASS |
| SRV-03 0 sets, empty load | `test_skipped_exercise.py:60` `(None, 0, None)` | PASS |
| SRV-04 422 | `test_skipped_exercise.py:66` | PASS |
| SRV-05 completion | `test_skipped_exercise.py:72` | PASS |
| SRV-06 idempotent | `test_skipped_exercise.py:78` | PASS |
| SRV-07 reads and `can_skip` | `test_skipped_exercise.py:112` | PASS |
| SRV-08 migration | `test_skipped_exercise.py:136` rows stay `done`, runs twice | PASS |
| SRV-09 not counted, and listed as not done with the reason | `test_skipped_readers.py:77` `summary["skipped_exercises"]` with date, training, exercise and `"Dor"`, `:87` total 22 with the last 20 listed, list and rule in both prompts in the test below it | PASS |
| SRV-10 progression and last session | `test_skipped_readers.py:71`, `test_skipped_exercise.py:124` | PASS |
| SRV-11 not a load point | `test_skipped_readers.py:101` | PASS |
| SRV-12 counts and reasons in the plan context | `test_skipped_readers.py:170` only the summarized cycle | PASS |
| SRV-13 no skips, same context | `test_skipped_readers.py:123` | PASS |

### Next pending exercise

| AC | `file:line` and assertion | Result |
| -- | ------------------------- | ------ |
| NEXT-01 last tick concludes | `exercise-card.test.tsx:388` | PASS |
| NEXT-02 next pending, wrapping | `tests/training/skip.test.ts:34`, `training-route.test.tsx:677` | PASS |
| NEXT-03 none left goes to summary | `training-route.test.tsx:710` | PASS |
| NEXT-04 notice, "Desfazer", 6 s, announced | `training-route.test.tsx:652`, `workout-summary.test.tsx:180` | PASS |
| NEXT-05 "Desfazer" | `training-route.test.tsx:691` written, `:838` held: `getOutboxItem(...3)` null and `'2 de 3 exercícios'` | PASS |
| NEXT-06 reduce motion | `training-route.test.tsx:336` `{ index: 1, animated: false }` (manual button, same `goTo`) | PASS |
| NEXT-07 concluded exercise does not move | `exercise-card.test.tsx:421` | PASS |
| NEXT-08 0.45 s wait | `training-route.test.tsx:814` still on card 1 at 400 ms, on card 2 at 460 ms | PASS |
| NEXT-09 a move by hand cancels | `training-route.test.tsx:665` buttons, `:803` `scrollBeginDrag` during the wait | PASS |

### Reason

| AC | `file:line` and assertion | Result |
| -- | ------------------------- | ------ |
| SKIP-01 four reasons, one at most | `skip.test.ts:4`, `workout-summary.test.tsx:142` | PASS |
| SKIP-02 none required | `workout-summary.test.tsx:155` | PASS |
| SKIP-03 sent as `skip_reason` | `training-route.test.tsx:732`, `tests/api/diary-endpoints.test.ts:463` | PASS |
| SKIP-04 nothing stored before confirming | `training-route.test.tsx:732` no queue item before the answer. The reason only lives in `useState` (`src/app/training/[date].tsx`) | PASS (weak assertion) |
| SKIP-05 "✓" and `minTouch` | `workout-summary.test.tsx:133`, `:142` | PASS |

### Reading the skipped record

| AC | `file:line` and assertion | Result |
| -- | ------------------------- | ------ |
| SHOW-01 `completed` is concluded | `tests/diary/done-dates.test.ts:27` (no case with skipped) | PASS |
| SHOW-02 pending skipped counts | `tests/local-store/drafts-repo.test.ts:245` `[['2026-12-07', 3]]` | PASS |
| SHOW-03 "Não feito", no load | `tests/diary/exercise-load-row.test.tsx:91`, `use-day-detail.test.tsx:310` | PASS |
| SHOW-04 out of Progressão and "Anterior" | `tests/diary/use-progression.test.tsx:322`, `test_skipped_exercise.py:124` | PASS |
| SHOW-05 art counts only done | `tests/share/day-share.test.ts:112` | PASS |
| SHOW-06 older server | `training-route.test.tsx:772` | PASS |
| SHOW-07 reopened concluded day | `training-route.test.tsx:761` | PASS |
| SHOW-08 all skipped, no sharing | `day-share.test.ts:112` block, `{ status: 'none' }`, `share-route.test.tsx:467` unreadable loads offer nothing | PASS |

**Status**: 47 of 47 matched. No defect reproduced.

**Spec-precision gaps**: the spec does not say what a skipped exercise can do when the workout is open again (the code now lets it be unmarked and done, which reads as right). SRV-09 "frequência" does not say whether a day with every exercise skipped still counts as a strength session (it does). SRV-12 does not say which cycles (only the one with the latest end date). SHOW-07 "resumo" was implemented as the "Treino concluído" view.

---

## Ranked Gaps

1. **Test only, not a code defect: the in-memory reset of a removed skip has no assertion** (mutant A11, `src/features/training/draft-store.ts:161`). The test at `draft-store.test.ts:1331` closes and reopens before ticking, so the stored row alone satisfies it. Adding `expect(item(2).skipReason).toBeNull()` right after its first `openWorkout(withRecord(null, later()))` passes on the real code and fails on the mutant (checked in a scratch copy).

### Round 2 gaps

| Round 2 gap | Status |
| ----------- | ------ |
| 1 unmarked skip locked, then sent as done with 0 sets | Fixed (`draft-store.ts:649`, test `:1313`, probes on the store and on the workout screen) |
| 2 held conclusion back after sign out | Fixed (`sign-out.ts:18`, `draft-store.ts:214`, tests `sign-out.test.ts:151` and `:1376`). Account deletion uses the same path |
| 3 removed skip left on the stored draft | Fixed (`draft-store.ts:204`, test `:1331`, probe with an older copy of the day) |
| Report list without the total | Fixed (`skipped_exercises_total`) |

Round 1 gaps stay closed. Closing the app loses a held conclusion: accepted in the risk table of `design.md`, which was already in the approved design (round 2 of this report cited only the later decision row). Partly ticked sets of a pending exercise are discarded: reported by the coordinator as approved by the owner with the design and tasks.

---

## Discrimination Sensor

Scratch copies outside the repositories (the backend copy without keys, data or environment files). Both real trees were left unchanged.

| Mutations | Result |
| --------- | ------ |
| A1 to A10, A12 to A19 (screen, store, diary, share) | Killed |
| A11 skip removed elsewhere stays skipped in memory | **Survived** (gap 1) |
| B1 to B7 (server) | Killed |
| C1 to C5, C7 to C12 (round 1 fixes) | Killed, including C7 that survived round 2 |
| C6 confirmed conclusion stays in the held memory | Survived, close to equivalent: the card has no path to conclude a held one again |
| D1 to D6 (round 2 fixes: unmark, stored row, sign out, held drop, report total) | Killed |

**Sensor depth**: P0 (data integrity), manual mutations
**Result**: 42 of 44 killed, 2 survived: PASS (neither breaks an AC, fix task 1 covers A11)

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code, surgical changes, no scope creep | OK |
| Matches patterns | OK |
| Spec-anchored outcome check | Gaps above |
| Per-layer coverage | Screen transitions under covered |
| Guidelines followed: both `CLAUDE.md` | OK (TDD and theory documents updated) |

---

## Migration and Deploy

- The new migration is idempotent, adds `status` with a database default (the old API keeps inserting during the deploy) and is listed in the deploy script. PASS.
- It runs after the older migration that already imports the new models. Checked on a database without the two columns: both run without error.
- Publish order (server first) still matters: an older server would store a queued skip as done.
- An app without this feature reading a skipped record shows it as a registered bodyweight load (only with two app versions on one account).

---

## Gate Check

- **App**: `npm run typecheck && npm run lint && npm test`: clean, 206 suites, 3707 passed, 0 failed (round 2: 3702, before the feature: 204 and 3611)
- **Backend**: `DATABASE_URL=sqlite:// venv/bin/pytest -q -p no:warnings`: 1164 passed, 1 skipped, 42 subtests (round 2: 1163, before: 1140)
- **Changed tests**: additions only in this round. The changes listed in round 1 stand

---

## UX and Accessibility Ideas

- "Desfazer" for 6 seconds is short for screen reader users (WCAG 2.2.1). Keep it until the next action when a screen reader is on.
- The rest countdown started on the previous card keeps running after the screen moves on. Show it or cancel it.
- When a pending exercise has ticked sets, say in the confirmation that they will not be saved.
- The reasons are single choice and are announced as checkboxes. Consider the radio role.
- The review of a concluded workout does not show the chosen reason.
- The website shows a skipped exercise as an empty load, and saving there turns it into done. Show "Não feito".
- "Descartar" on a refused skip says "As cargas digitadas serão apagadas", and there are none.

---

## Fix Plans

1. Before committing: add the assertion of gap 1 to `tests/training/draft-store.test.ts:1331`.

## Summary

**Overall**: Ready. All 47 ACs have evidence, the gates are green, the gaps of rounds 1 and 2 are closed and no new defect was found. The sensor left one weak assertion, which the strict rule of the skill turns into a fix task: it is one line and does not change the code. Not verified: a real device (swipe, screen reader, the 450 ms move) and the migration against a real database. Publish the server before the app.
