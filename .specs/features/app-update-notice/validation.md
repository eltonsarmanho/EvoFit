# app-update-notice Validation

**Date**: 2026-12-27
**Spec**: `.specs/features/app-update-notice/spec.md`
**Diff range**: app `7b12ab4..7eccf58` (`feat/app-update-notice`), backend `62f9584f` (`feat/app-version`)
**Verifier**: independent sub-agent (author ≠ verifier)
**Verdict**: PASS ✅ (round 2)

All 11 criteria are covered and every injected fault is now killed. One deploy step stays open outside Git: the server compose file must hand `APP_LATEST_IOS` and `APP_LATEST_ANDROID` to the API. Until then no student sees the card.

Round 1 (over `7b12ab4..fea0fb4`) was FAIL: M1, M2, M9 and M10 survived, and the guard allowlist accepted a longer address (G3). Commit `7eccf58` addresses the five.

---

## Task Completion

No `tasks.md` (tasks implicit, one per commit). `fea0fb4`, `7eccf58` (app) and `62f9584f` (backend) are present.

---

## Spec-Anchored Acceptance Criteria

App paths are in the app worktree, `BE:` paths in the backend worktree.

| Criterion | Spec-defined outcome | `file:line` + assertion | Result |
| --------- | -------------------- | ----------------------- | ------ |
| UPD-01 read on focus and foreground | reads the version of the device platform | `tests/app-update/update-card.test.tsx:95` after `listener('active')` and `:182` after the focus callback, `expect(card()).toBeTruthy()` | ✅ PASS |
| UPD-02 card with texts | "Nova versão disponível", "Versão <x> do EvoFit na loja.", "Atualizar", "Agora não", on the Início, number by number | `update-card.test.tsx:80-83` `getByText('Versão 1.0.9 do EvoFit na loja.')`, both buttons. `tests/app-update/domain.test.ts:3-12` `expect(isNewer(published, installed)).toBe(newer)`. `tests/auth/home-screen.test.tsx:281` `getByText('cartão de versão')` on the Início | ✅ PASS |
| UPD-03 opens the store | exact App Store and Play Store pages | `update-card.test.tsx:108` `expect(open).toHaveBeenCalledWith(url)` for both platforms | ✅ PASS |
| UPD-04 "Agora não" | card hidden for that version, per student, survives "Sair" | `update-card.test.tsx:118-124` `expect(card()).toBeNull()`, entries `[['7:update:dismissed','1.0.9']]`, `tests/local-store/user-data.test.ts:82-87` row remains after `eraseUser` | ✅ PASS |
| UPD-05 newer than refused | card again | `update-card.test.tsx:130` `getByText('Versão 1.0.10 do EvoFit na loja.')` | ✅ PASS |
| UPD-06 equal or older | no card | `update-card.test.tsx:142` `expect(screen.toJSON()).toBeNull()` with 1.0.8 and 1.0.7 | ✅ PASS |
| UPD-07 failure, 404, no value, not a version | neither card nor error | `update-card.test.tsx:142,152,160` and `:194` (a re-read that fails after a good one) `expect(screen.toJSON()).toBeNull()`, `domain.test.ts:15-18` | ✅ PASS |
| UPD-08 store does not open | exact message | `update-card.test.tsx:171` `getByText('Não foi possível abrir a loja. Procure por EvoFit na loja do seu aparelho.')` | ✅ PASS |
| UPD-09 authenticated read | `{"ios": v\|null, "android": v\|null}` | `BE:tests/tenancy/test_app_version.py:31-35` `assert read(w) == {"ios": "1.0.9", "android": "1.0.10"}` | ✅ PASS (see the open deploy step for production) |
| UPD-10 missing or not `n.n.n` | `null` for that one | `BE:test_app_version.py:27-28`, `:38-43` `== {"ios": None, "android": "1.0.9"}` | ✅ PASS |
| UPD-11 no token | 401 | `BE:test_app_version.py:46-51` `assert r.status_code == 401 and "1.0.9" not in r.text` | ✅ PASS |

**Status**: ✅ 11/11 covered. No spec-precision gaps.

---

## Edge Cases

- [x] Multi-digit parts: `domain.test.ts:5,11` (1.0.10 against 1.0.9, both directions).
- [x] Large text, one below the other: `update-card.test.tsx:201,203` `not.toHaveStyle({ flexDirection: 'row' })` and "Atualizar" before "Agora não". `update-card.tsx:29-46` is a column `View`.
- [x] Only the refused version is stored: `update-card.test.tsx:119` asserts the whole store.

---

## Discrimination Sensor

Faults injected only in disposable copies (`git archive` of `7eccf58` and `62f9584f`) under the session scratchpad. Both worktrees had the same `git status --porcelain` before and after the sensor.

| # | File | Fault | Killed? |
| - | ---- | ----- | ------- |
| M1 | `src/features/home/components/home-screen.tsx:67` | `<UpdateCard />` removed | ✅ Killed (survived in round 1) |
| M2 | `src/features/app-update/use-app-update.ts:39-43` | no read on focus | ✅ Killed (survived in round 1) |
| M3 | `use-app-update.ts:47` | no read on foreground | ✅ Killed |
| M4 | `src/features/app-update/update-card.tsx:22` | stores swapped | ✅ Killed |
| M5 | `src/features/app-update/domain.ts:11` | text comparison instead of numbers | ✅ Killed |
| M6 | `use-app-update.ts:58` | refusal ignored | ✅ Killed |
| M7 | `use-app-update.ts:63` | refusal not persisted | ✅ Killed |
| M8 | `src/services/local-store/user-data.ts:11` | refusal erased on sign out | ✅ Killed |
| M9 | `use-app-update.ts:55` | `!published.isError` removed | ✅ Killed (survived in round 1) |
| M10 | `update-card.tsx:52` | button and action side by side | ✅ Killed (survived in round 1) |
| M11 | `update-card.tsx:24` | store failure silent | ✅ Killed |
| B1 | `BE:api/routes/app_version.py:17` | `fullmatch` → `match` | ✅ Killed |
| B2 | `BE:app_version.py:23` | platforms swapped | ✅ Killed |
| B3 | `BE:app_version.py:21` | authentication removed | ✅ Killed |
| B4 | `BE:app_version.py:17` | invalid value passed through | ✅ Killed |

**Sensor depth**: extended (15 faults, plus 4 probes of the guard)
**Result**: 15/15 killed - PASS ✅

M1 to M11 were re-run on `7eccf58`. B1 to B4 are from round 1, since the backend commit did not change.

---

## Guard test change (`tests/build-guards.test.ts:47-49`)

Accepted. UPD-03 requires the two public store pages in the code, and they are not servers of the app. The allowlist names the exact app (App Store id and package) and now ends each at the closing quote. All four probes fail the guard: a foreign server address (G1), another App Store id (G2), a longer id (G3) and a longer package (G4). The change in `tests/routes/root-layout.test.tsx:200` adds `/app/version` to the reads the Início is allowed to make, which is also justified.

The `testID="update-card"` added in `update-card.tsx:30` is the only source change in `7eccf58` and has no behavior.

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code, surgical, no scope creep | ✅ |
| Matches patterns (endpoint with Zod, `response_cache` device choice, `StatusMessage`, tokens) | ✅ |
| Every test maps to a requirement or edge case | ✅ |
| Per-layer coverage (hook wiring and placement) | ✅ |
| Documented guidelines followed: `CLAUDE.md` | ✅ |

---

## Gate Check

| Gate | Result |
| ---- | ------ |
| `npx tsc --noEmit` | exit 0 |
| `npx expo lint` | exit 0 |
| `npx jest -w 2` | 218 suites, 3914 passed, 0 failed, 0 skipped |
| backend `pytest` (whole suite, round 1, same commit) | 1567 passed, 7 skipped (none in the new test file), 0 failed |

Test count only grew. No assertion was removed.

---

## Open deploy step (not a code gap)

`deploy.sh:20` uses `docker-compose.hostinger.yml`, whose `api` service lists its variables one by one without `APP_LATEST_IOS` or `APP_LATEST_ANDROID` and has no `env_file`. `.dockerignore` keeps `.env` out of the image. The file is not versioned. The local copy was read and the server copy was not inspected.

At the deploy, with the owner's authorization: add both variables to the `api` environment, recreate the container and check `GET /app/version`. The spec records this under "Publicação".

---

## Requirement Traceability Update

| Requirement | New Status |
| ----------- | ---------- |
| UPD-01 to UPD-11 | ✅ Verified |

---

## Summary

**Overall**: ✅ Ready (code), with one deploy step open
**Spec-anchored check**: 11/11 criteria matched the spec outcome
**Sensor**: 15/15 faults killed
**Gate**: tsc and lint exit 0, 3914 app tests, 1567 backend tests
**Not verified here**: device behavior on iOS and Android, and the server's own compose file.
