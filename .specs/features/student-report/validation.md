# Student Report Validation

**Date**: 2026-12-27
**Spec**: `.specs/features/student-report/spec.md`
**Diff range**: f76944f..b5be281
**Verifier**: independent sub-agent (author ≠ verifier)
## Validation: FAIL

---

## Blocker

**G1. An expired access token is never refreshed on this request (REL-03, REL-13).**
`src/services/endpoints/report.ts:25` asks with `responseType: 'arraybuffer'`, so on React Native the error body of a 401 is an `ArrayBuffer` too (`react-native/Libraries/Network/XMLHttpRequest.js`, `case 'arraybuffer'`, and axios `lib/adapters/xhr.js` returns `request.response`). `isTokenInvalid401` (`src/services/api/errors.ts`) reads `data.detail`, finds nothing and the interceptor neither refreshes nor retries. The access token lives 900 s (backend `api/mobile_auth/config.py:9`). The student sees "Não foi possível gerar o relatório." and "Tentar de novo" keeps failing until another request renews the token.

Reproduced in a disposable copy with the real interceptors and an adapter that answers 401 with the JSON body as bytes: `getReport` rejected with `AppApiError: HTTP request failed` and `refresh` was not the way out. No test in the repo covers this path, because `tests/report/report-endpoint.test.ts:5` spies `apiClient.get`.

**Fix task**: make the token rejection readable for a binary request (decode an `ArrayBuffer` body in the interceptor or in `isTokenInvalid401`), with a test that goes through the real interceptors: 401 as bytes, one refresh, one retry, PDF returned.

---

## Task Completion

No `tasks.md` (small feature). One commit, b5be281.

## Spec-Anchored Acceptance Criteria

| AC | Spec-defined outcome | `file:line` + assertion | Result |
| -- | -------------------- | ----------------------- | ------ |
| REL-01 | row and text right below the personal data | `tests/profile/profile-screen.test.tsx:146` `expect(at(row)).toBe(at('Editar dados') + 1)`, `:151` `toHaveBeenCalledWith('/relatorio')` | PASS |
| REL-02 | 30/45/60/90, 30 selected, Resumido selected, Completo | `tests/report/report-screen.test.tsx:75-78` | PASS |
| REL-03 | one GET with `days`, `report_type`, student token | `report-screen.test.tsx:87-88`, `report-endpoint.test.ts:15-21` | FAIL (G1), the token is not renewed |
| REL-04 | "Preparando seu relatório…" with "Cancelar" | `report-screen.test.tsx:96-97`, `:100` `press('Cancelar')` | PASS |
| REL-05 | abort and discard on cancel or leave | `report-screen.test.tsx:102-104`, `:113` | PASS, discard during the file write not covered (M9) |
| REL-06 | dates, size, server name, announced | `report-screen.test.tsx:120`, `report-endpoint.test.ts:22,29` | PARTIAL, the announcement has no assertion (M7) |
| REL-07 | iOS hands the PDF to the share sheet | `report-screen.test.tsx:123` | PASS |
| REL-08 | Android opens with read access to that file | `report-screen.test.tsx:132` (`flags: 1`) | PASS |
| REL-09 | Android shares | `report-screen.test.tsx:138` `toHaveBeenCalledTimes(1)` | PASS |
| REL-10 | the two platform messages | `report-screen.test.tsx:152` | PASS |
| REL-11 | back to the selection keeping the last choice | `report-screen.test.tsx:163` (period only) | PARTIAL, size not asserted (M8) |
| REL-12 | disabled and message offline | `report-screen.test.tsx:181-182` | PASS |
| REL-13 | failure, 60 s, not a PDF, "Tentar de novo" | `report-screen.test.tsx:189-193`, `report-endpoint.test.ts:19,37` | PASS for the mocked paths, see G1 |
| REL-14 | previous PDF deleted on leave, regenerate, sign out | `report-screen.test.tsx:159-174` | PARTIAL, sign out has no test and only the screen unmount deletes (G3) |
| REL-15 | nothing in logs, route params, SQLite, persisted cache | `tests/build-guards.test.ts:57` (console only) | PASS for logs, the rest by inspection (plain async call, `router.push('/relatorio')` without params, no store) |
| REL-16 | periods stacked without cutting text | `report-screen.test.tsx:200,205` | PASS |
| REL-17 | another student signed in, PDF discarded | `report-screen.test.tsx:217-218` | PASS |

## Discrimination Sensor

Disposable copy under the session scratchpad (`git archive b5be281`), tests `tests/report` and `tests/profile/profile-screen`. The worktree `git status` was empty before and after.

| # | File:line | Mutation | Killed? |
| - | --------- | -------- | ------- |
| M1 | `src/services/endpoints/report.ts:33` | PDF check removed | Killed |
| M2 | `src/features/report/report-screen.tsx:65` | session generation check removed | Killed |
| M3 | `report-screen.tsx:55` | no abort on leaving | Killed |
| M4 | `report-screen.tsx:81` | `change()` keeps the file | Killed |
| M5 | `report-screen.tsx:55` | file kept on leaving | Killed |
| M6 | `src/features/report/file.ts:8` | write grant instead of read | Killed |
| M7 | `report-screen.tsx:165` | "Relatório pronto" as plain `Text`, not announced | Survived |
| M8 | `report-screen.tsx:83` | `change()` resets the size | Survived |
| M9 | `report-screen.tsx:72` | late file not removed after a stale write | Survived |
| M10 | `report-screen.tsx:144` | generate enabled offline | Killed |
| M11 | `report-screen.tsx:46` | default size Completo | Killed |
| M12 | `src/services/endpoints/report.ts:16` | fallback name off by one day | Killed |

**Result**: 9/12 killed.

## Native calls checked against node_modules (jest mocks them)

- `expo-file-system` 58.0.18: `Directory.create({intermediates, idempotent})`, `File.create({overwrite})` and `write(Uint8Array)` are valid (native `Either<String, NativeArrayBuffer>` accepts typed arrays, Android `FrontendConverter.cpp` and iOS `ArrayBuffer.swift`). `contentUri` comes from the package's FileProvider, whose paths include the cache.
- `expo-intent-launcher` 58.0.3: `startActivityAsync('android.intent.action.VIEW', {data, type, flags: 1})` is valid, 1 is `FLAG_GRANT_READ_URI_PERMISSION`, no viewer rejects. It needs a new native build (1.0.8 not yet generated).
- `expo-sharing` 58.0.24: shares through its own FileProvider with no extra copy.
- `axios` 1.22.0 on React Native: XHR adapter, `arraybuffer` is supported for success. It breaks the 401 handling (G1).

None of this replaces a test on a device, which was not done.

## Code Quality

Small and in the repo's patterns, no unrelated changes. Guidelines followed: `CLAUDE.md`. Per-layer coverage gap: the endpoint test bypasses the interceptors. Interactive UAT not performed.

## Edge Cases and minor findings

- G3. `removeReports` runs only on the report screen (`report-screen.tsx:53,56`, `file.ts`). If the app is killed there, the PDF stays in the cache, and "Sair" does not delete it (REL-14 names sign out).
- G4. A quick second tap on "Abrir" or "Salvar ou enviar" is rejected by the native module (activity or share already in progress), and `hand()` (`report-screen.tsx:86-93`) then shows "Não foi possível abrir o PDF" although the first tap worked. Read from the native code, not tried on a device.
- G5. Offline after a failure, "Tentar de novo" is disabled with no explanation (the offline message is only in the selection step).

## Gate Check

- **Gate command**: `npx jest -w 2`, `npm run typecheck`, `npm run lint`
- **Result**: 220 suites, 3932 passed, 0 failed, 0 skipped, typecheck and lint clean. Jest warned that a worker did not exit gracefully.
- **Test count**: 3914 before (derived), 3932 after, +18, no test removed.

## Requirement Traceability Update

`spec.md` was not edited. REL-03: Needs Fix. REL-06, REL-11, REL-14: partial. The others: verified by jest (no device).

## Summary

**Overall**: Not ready. One blocker (G1), three surviving mutants (M7, M8, M9) and three minor findings.
