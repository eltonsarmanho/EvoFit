# Student Report Validation

**Date**: 2026-12-27
**Spec**: `.specs/features/student-report/spec.md`
**Diff range**: f76944f..860b06d
**Verifier**: independent sub-agent (author ≠ verifier), second round

## Validation: PASS

---

## First round (f76944f..b5be281) and how each gap was closed

| Gap | Closed by | Evidence |
| --- | --------- | -------- |
| G1 blocker, expired token never renewed for a binary request | `src/services/api/errors.ts` decodes an `ArrayBuffer` body before the token check | `tests/report/report-refresh.test.ts:31-34`, `tests/api/errors.test.ts:153-155` |
| G2 three surviving mutants (M7, M8, M9) | new assertions | `tests/report/report-screen.test.tsx:125,169,229-239` |
| G3 "Sair" did not delete the PDF | `removeReports()` in `signOutDiscarding` | `tests/training/sign-out.test.ts:171` |
| G4 second tap showed a false error | `handing` ref in `hand()` | `report-screen.test.tsx:250-251` |
| G5 retry off with no explanation | offline message in the failed step | `report-screen.test.tsx:262-263` |

## Task Completion

No `tasks.md` (small feature). Commits b5be281, 03cb63f and 860b06d.

## Spec-Anchored Acceptance Criteria

| AC | Spec-defined outcome | `file:line` + assertion | Outcome |
| -- | -------------------- | ----------------------- | ------- |
| REL-01 | row and text right below the personal data | `tests/profile/profile-screen.test.tsx:146` `expect(at(row)).toBe(at('Editar dados') + 1)`, `:151` `toHaveBeenCalledWith('/relatorio')` | covered |
| REL-02 | 30/45/60/90, 30 selected, Resumido selected, Completo | `tests/report/report-screen.test.tsx:80-83` | covered |
| REL-03 | one GET with `days`, `report_type`, student token | `report-screen.test.tsx:92-93`, `report-endpoint.test.ts:15`, `report-refresh.test.ts:31-34` | covered |
| REL-04 | "Preparando seu relatório…" with "Cancelar" | `report-screen.test.tsx:101-102` | covered |
| REL-05 | abort and discard on cancel or leave | `report-screen.test.tsx:107-109,118,238-239` | covered |
| REL-06 | dates, size, server name, announced | `report-screen.test.tsx:125-126`, `report-endpoint.test.ts:22,29` | covered |
| REL-07 | iOS hands the PDF to the share sheet | `report-screen.test.tsx:129` | covered |
| REL-08 | Android opens with read access to that file | `report-screen.test.tsx:138` (`flags: 1`) | covered |
| REL-09 | Android shares | `report-screen.test.tsx:144` | covered |
| REL-10 | the two platform messages | `report-screen.test.tsx:158,251` | covered |
| REL-11 | back to the selection keeping the last choice | `report-screen.test.tsx:169,171` | covered |
| REL-12 | disabled and message offline | `report-screen.test.tsx:189-190,262-263` | covered |
| REL-13 | failure, 60 s, not a PDF, "Tentar de novo" | `report-screen.test.tsx:197-201`, `report-endpoint.test.ts:15,37` | covered |
| REL-14 | previous PDF deleted on leave, regenerate, sign out | `report-screen.test.tsx:172,178,182`, `sign-out.test.ts:171` | covered |
| REL-15 | nothing in logs, route params, SQLite, persisted cache | `tests/build-guards.test.ts:57` (console) | covered for logs, the rest by inspection (plain async call, route without params, no store) |
| REL-16 | periods stacked without cutting text | `report-screen.test.tsx:208,213` | covered |
| REL-17 | another student signed in, PDF discarded | `report-screen.test.tsx:225-226` | covered |

## Discrimination Sensor

Disposable copies under the session scratchpad. The worktree `git status` was empty before and after.

First round, at b5be281: M1 to M6 and M10 to M12 killed (PDF check, session check, abort and file removal on leaving, removal on going back, read grant, offline button, default size, fallback name). M7, M8 and M9 survived. Those files changed only in `hand()` and the failed step since then.

Second round, at 860b06d:

| # | File:line | Mutation | Killed? |
| - | --------- | -------- | ------- |
| M7 | `src/features/report/report-screen.tsx:176` | "Relatório pronto" not announced | Killed |
| M8 | `report-screen.tsx:85` | going back resets the size | Killed |
| M9 | `report-screen.tsx:74` | stale write is shown as ready | Killed |
| M9b | `report-screen.tsx:74` | stale write returns without removing the files | Survived, equivalent in practice |
| M13 | `src/services/api/errors.ts:60` | bytes not decoded for the token check | Killed |
| M14 | `src/features/training/sign-out.ts:21` | sign out keeps the report | Killed |
| M15 | `report-screen.tsx:89` | second tap not ignored | Killed |
| M16 | `report-screen.tsx:97` | buttons stay dead after the first use | Killed |
| M17 | `report-screen.tsx:163` | no offline reason after a failure | Killed |

M9b: cancelling and leaving already remove the folder (`change()` and the unmount cleanup), so the removal after a stale write is a second line of defence. The mock `write` does not create the file, so no test can tell the two apart.

**Result**: every non-equivalent mutant of this round was killed.

## Native calls checked against node_modules (jest mocks them)

- `expo-file-system` 58.0.18: `Directory.create({intermediates, idempotent})`, `File.create({overwrite})` and `write(Uint8Array)` are valid, and `contentUri` comes from the package's FileProvider, whose paths include the cache.
- `expo-intent-launcher` 58.0.3: `startActivityAsync('android.intent.action.VIEW', {data, type, flags: 1})` is valid, 1 is `FLAG_GRANT_READ_URI_PERMISSION`. It needs a new native build (1.0.8 not yet generated).
- `expo-sharing` 58.0.24: shares through its own FileProvider with no extra copy.
- `axios` 1.22.0 on React Native: XHR adapter, `arraybuffer` gives bytes on success and on error, now handled.

## Code Quality

Small, in the repo's patterns, no unrelated changes. Guidelines followed: `CLAUDE.md`. Interactive UAT and device tests not performed.

## Residual notes (not blocking)

- A PDF left by an app killed on the report screen stays in the app cache until the screen is opened again or "Sair" runs. A session that just expires, and the sign-out fallbacks of `use-sign-out.ts` (no session, unreadable queue), do not remove it.
- The token decoding of the bytes was checked with `ArrayBuffer` in jest, not on Hermes on a device.

## Gate Check

- **Gate command**: `npx jest -w 2`, `npm run typecheck`, `npm run lint`
- **Outcome**: 221 suites, 3938 tests passed, 0 skipped, typecheck and lint clean. Jest warned that a worker did not exit gracefully.
- **Test count**: 3914 before the feature (derived), 3938 after, no test removed.

## Requirement Traceability Update

`spec.md`: REL-01 to REL-17 set to Verified (by jest and inspection, no device).

## Summary

**Overall**: Ready for the device test (generate both sizes, open and save on Android and iOS, generate after the token expired).
