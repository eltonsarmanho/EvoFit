# app-update-notice Validation

**Date**: 2026-12-27
**Spec**: `.specs/features/app-update-notice/spec.md`
**Diff range**: app `7b12ab4..fea0fb4` (`feat/app-update-notice`), backend `62f9584f` (`feat/app-version`)
**Verifier**: independent sub-agent (author ≠ verifier)
**Verdict**: FAIL ❌

The code does what the criteria say. The verdict is FAIL because three behavior faults on spec criteria survive the tests, and the production compose file does not hand the two new variables to the API.

---

## Task Completion

No `tasks.md` (tasks implicit, one per commit). `fea0fb4` (app) and `62f9584f` (backend) are present.

---

## Spec-Anchored Acceptance Criteria

App paths are in the app worktree, `BE:` paths in the backend worktree.

| Criterion | Spec-defined outcome | `file:line` + assertion | Result |
| --------- | -------------------- | ----------------------- | ------ |
| UPD-01 read on focus and foreground | reads the version of the device platform | `tests/app-update/update-card.test.tsx:82-91` `listener('active')` then `expect(card()).toBeTruthy()`. Focus: no assertion, the mock at `:21-23` turns focus into a mount effect and the query already reads on mount (M2 survived) | ❌ GAP (focus) |
| UPD-02 card with texts | "Nova versão disponível", "Versão <x> do EvoFit na loja.", "Atualizar", "Agora não", on the Início, number by number | `update-card.test.tsx:76-79` `getByText('Versão 1.0.9 do EvoFit na loja.')`, `getByRole('button', { name: 'Atualizar' })`. `tests/app-update/domain.test.ts:3-12` `expect(isNewer(published, installed)).toBe(newer)`. "No Início": no assertion, `tests/auth/home-screen.test.tsx:41` mocks the card to null (M1 survived) | ❌ GAP (placement) |
| UPD-03 opens the store | exact App Store and Play Store pages | `update-card.test.tsx:94-104` `expect(open).toHaveBeenCalledWith(url)` for both platforms | ✅ PASS |
| UPD-04 "Agora não" | card hidden for that version, per student, survives "Sair" | `update-card.test.tsx:114-120` `expect(card()).toBeNull()`, entries `[['7:update:dismissed','1.0.9']]`, `tests/local-store/user-data.test.ts:82-87` row remains after `eraseUser` | ✅ PASS |
| UPD-05 newer than refused | card again | `update-card.test.tsx:126` `getByText('Versão 1.0.10 do EvoFit na loja.')` | ✅ PASS |
| UPD-06 equal or older | no card | `update-card.test.tsx:138` `expect(screen.toJSON()).toBeNull()` with 1.0.8 and 1.0.7 | ✅ PASS |
| UPD-07 failure, 404, no value, not a version | neither card nor error | `update-card.test.tsx:138,148,156` `toJSON()).toBeNull()`, `domain.test.ts:15-18`. A re-read that fails after a good one is not covered (M9 survived) | ❌ GAP (re-read) |
| UPD-08 store does not open | exact message | `update-card.test.tsx:167` `getByText('Não foi possível abrir a loja. Procure por EvoFit na loja do seu aparelho.')` | ✅ PASS |
| UPD-09 authenticated read | `{"ios": v\|null, "android": v\|null}` | `BE:tests/tenancy/test_app_version.py:31-35` `assert read(w) == {"ios": "1.0.9", "android": "1.0.10"}` | ✅ PASS in code, see Fix 1 for production |
| UPD-10 missing or not `n.n.n` | `null` for that one | `BE:test_app_version.py:27-28`, `:38-43` `== {"ios": None, "android": "1.0.9"}` | ✅ PASS |
| UPD-11 no token | 401 | `BE:test_app_version.py:46-51` `assert r.status_code == 401 and "1.0.9" not in r.text` | ✅ PASS |

**Status**: 8/11 fully covered, 3 with a partial gap. No spec-precision gaps.

---

## Edge Cases

- [x] Multi-digit parts: `domain.test.ts:5,11` (1.0.10 against 1.0.9, both directions).
- [x] Large text, one below the other: by inspection only. `update-card.tsx:29-46` is a column `View`, so the two are stacked at every text size. No assertion (M10 survived).
- [x] Only the refused version is stored: `update-card.test.tsx:115` asserts the whole store.

---

## Discrimination Sensor

Faults injected only in disposable copies (`git archive` of each commit) under the session scratchpad. Both worktrees had the same `git status --porcelain` before and after the sensor.

| # | File | Fault | Killed? |
| - | ---- | ----- | ------- |
| M1 | `src/features/home/components/home-screen.tsx:67` | `<UpdateCard />` removed | ❌ Survived (whole suite, 3911 passed) |
| M2 | `src/features/app-update/use-app-update.ts:39-43` | no read on focus | ❌ Survived |
| M3 | `use-app-update.ts:47` | no read on foreground | ✅ Killed |
| M4 | `src/features/app-update/update-card.tsx:22` | stores swapped | ✅ Killed |
| M5 | `src/features/app-update/domain.ts:11` | text comparison instead of numbers | ✅ Killed |
| M6 | `use-app-update.ts:58` | refusal ignored | ✅ Killed |
| M7 | `use-app-update.ts:63` | refusal not persisted | ✅ Killed |
| M8 | `src/services/local-store/user-data.ts:11` | refusal erased on sign out | ✅ Killed |
| M9 | `use-app-update.ts:55` | `!published.isError` removed | ❌ Survived |
| M10 | `update-card.tsx:51` | button and action side by side | ❌ Survived (layout) |
| M11 | `update-card.tsx:24` | store failure silent | ✅ Killed |
| B1 | `BE:api/routes/app_version.py:17` | `fullmatch` → `match` | ✅ Killed |
| B2 | `BE:app_version.py:23` | platforms swapped | ✅ Killed |
| B3 | `BE:app_version.py:21` | authentication removed | ✅ Killed |
| B4 | `BE:app_version.py:17` | invalid value passed through | ✅ Killed |

**Sensor depth**: extended (15 faults)
**Result**: 11/15 killed - FAIL ❌

---

## Guard test change (`tests/build-guards.test.ts:47-49`)

Accepted. UPD-03 requires the two public store pages in the code, and they are not servers of the app. The allowlist names the exact app (App Store id and package), not the whole domains. Probes: a foreign server address (G1) and another App Store id (G2) still fail the guard. Residual: the two entries have no end boundary, so `id68447382730` passes (G3). Cosmetic. The change in `tests/routes/root-layout.test.tsx:200` adds `/app/version` to the reads the Início is allowed to make, which is also justified.

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code, surgical, no scope creep | ✅ |
| Matches patterns (endpoint with Zod, `response_cache` device choice, `StatusMessage`, tokens) | ✅ |
| Every test maps to a requirement or edge case | ✅ |
| Per-layer coverage (hook wiring and placement) | ❌ see M1, M2, M9 |
| Documented guidelines followed: `CLAUDE.md` | ✅ |

---

## Gate Check

| Gate | Result |
| ---- | ------ |
| `npx tsc --noEmit` | exit 0 |
| `npx expo lint` | exit 0 |
| `npx jest -w 2` | 218 suites, 3911 passed, 0 failed, 0 skipped |
| backend `pytest` (whole suite) | 1567 passed, 7 skipped (none in the new test file), 0 failed |

Test count only grew. No assertion was removed.

---

## Fix Plans

### Fix 1: production never receives the version (Major, deploy step)

- **Root cause**: `deploy.sh:20` uses `docker-compose.hostinger.yml`, whose `api` service lists its variables one by one (lines 47-68) without `APP_LATEST_IOS` or `APP_LATEST_ANDROID`, and has no `env_file`. `.dockerignore` keeps `.env` out of the image. Setting the values in `.env` would leave both `null`, so no student sees the card.
- **Scope**: the file is not versioned (`*.yml` in `.gitignore`), so the diff could not carry it. The local copy was read. The server copy was not inspected.
- **Fix task**: add `APP_LATEST_IOS=${APP_LATEST_IOS:-}` and `APP_LATEST_ANDROID=${APP_LATEST_ANDROID:-}` to the `api` environment, note that changing them needs the container recreated, and check `GET /app/version` after the deploy. Needs the owner's authorization for the server.

### Fix 2: nothing proves the card is on the Início (Major, M1)

A test on `HomeScreen` with the real `UpdateCard` (or a marked mock) asserting it renders.

### Fix 3: read on focus untested (Minor, M2)

Make the `useFocusEffect` mock keep the callback, fire it after the first read and assert the second read.

### Fix 4: failed re-read untested (Minor, M9)

Show the card, make the next read reject, fire `active`, assert `toJSON()` is null.

### Fix 5: allowlist without end boundary (Cosmetic, G3)

---

## Requirement Traceability Update

| Requirement | New Status |
| ----------- | ---------- |
| UPD-03, 04, 05, 06, 08, 09, 10, 11 | ✅ Verified |
| UPD-01, 02, 07 | ❌ Needs Fix (test gap) |

---

## Summary

**Overall**: ⚠️ Issues
**What works**: comparison, both store links, refusal per student that survives sign out, silent failure on the first read, backend route and its authentication.
**Not verified here**: device behavior on iOS and Android, and the server's own compose file.
