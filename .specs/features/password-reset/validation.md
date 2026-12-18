# password-reset Validation

**Date**: 2026-12-16 (round 3)
**Spec**: `.specs/features/password-reset/spec.md`
**Diff range**: `e81b349..535c1e9` (c416942 hook, endpoint and texts, ff0f725 screen, route and login link, 49f31ff docs, fc8025b fixes from round 1, 535c1e9 tests and spec edge cases from round 2)
**Verifier**: independent sub-agent (author != verifier)

**Result**: PASS

All nine criteria are covered and every mutant of testable behavior is killed.

---

## Round History

- Round 1 (`e81b349..49f31ff`): FAIL. PWRESET-09 was tested for privacy only, M21, M22, M24 and M25 survived, and "Enviar link" stayed disabled without saying why after "Usar outro e-mail".
- Round 2 (fc8025b): M21 and M22 are killed, PWRESET-09 is covered, the button shows the wait, and the result screen says "Precisa de internet.". The focus gap was a real bug: the two fragments had no key, so the form title was reused as the result title and never took the focus.
- Round 2 (fc8025b): FAIL. M24 and M33 survived (weak and missing tests).
- Round 3 (535c1e9): PASS. Only M24 and M33 were run again, both killed.

---

## Spec-Anchored Acceptance Criteria

`route` is `tests/routes/forgot-password-route.test.tsx`. Other paths are under `tests/`.

| Criterion | Spec-defined outcome | `file:line` + assertion | Result |
| --------- | -------------------- | ----------------------- | ------ |
| PWRESET-01 | Link "Esqueci minha senha", at least 44 pt, old text gone, opens `/forgot-password` with the typed e-mail | `route:40-42` role, name, `minHeight >= 44`, old text absent. `route:50-52` pathname, param and field. `route:60` empty field | PASS |
| PWRESET-02 | Bar "Redefinir senha", title, intro, field prefilled, "Enviar link" | `route:68-72`. Exact strings in `auth/messages.test.ts:100-110`. Back with no previous screen `route:195-200` | PASS |
| PWRESET-03 | "Informe um e-mail válido.", field highlighted, no server call | `route:82-83`. `auth/use-password-reset.test.tsx:57-59` | PASS |
| PWRESET-04 | Trimmed e-mail, loading button, one request in flight | `auth/use-password-reset.test.tsx:81-83`. `route:93-94`. `api/auth-endpoints.test.ts:243-247` route, body, no `authorization` header | PASS |
| PWRESET-05 | Title, fixed text, 3 steps, "Voltar para o login", no account existence | `route:92-99`. `auth/messages.test.ts:111-114` | PASS |
| PWRESET-06 | "Reenviar em m:ss" disabled, per second, then "Reenviar link" repeats the request | `auth/use-password-reset.test.tsx:102-113`. `route:107-110` result screen. `route:120-122` and `:192` form button shows the wait and sends nothing. `route:134` "Reenviar link" after 61 s | PASS |
| PWRESET-07 | Network, 429 countdown and generic texts, e-mail kept | `auth/use-password-reset.test.tsx:133-135,145-149,163-164`. `route:135-136` failed resend on the result screen. `route:222-223,230,237` | PASS |
| PWRESET-08 | "Enviar link" disabled and "Precisa de internet." | `route:246-249`. Result screen `route:153-154` | PASS |
| PWRESET-09 | Announce, focus on the result title, at least `minTouch`, no cut text at `largeText`, no e-mail in log, cache or SQLite | `route:169` focus event. `route:170` success announced. `route:179,181` 44 pt on "Reenviar", "Usar outro e-mail" and "Voltar para o login". `route:260` privacy. Large text: the screen is a single column and `ui/large-font.test.tsx:72` forbids `numberOfLines` and font caps across `src` | PASS |

**Status**: 9 of 9 matched.

**Spec-precision gaps**: closed in 535c1e9. `spec.md:65` records the wait on "Enviar link" (any e-mail, also after a 429) and `spec.md:66` the offline result screen. Both match the code and `route:120,153-154`.

---

## Discrimination Sensor

Run in a throwaway worktree of fc8025b with `node_modules` linked, removed afterward. The seven suites of the feature ran against each mutant (119 tests).

| Mutants | Fault | Killed? |
| ------- | ----- | ------- |
| M1..M8 (`use-password-reset.ts`) | skip validation, shorter or missing wait, ignore `Retry-After`, 429 as generic, no double submit guard, untrimmed e-mail, "Usar outro e-mail" keeps the sent state | Killed |
| M9, M10 | e-mail logged, Bearer header sent | Killed |
| M11..M14 (`login-form.tsx`) | link does nothing, drops the e-mail, 20 pt target, button role | Killed |
| M15..M20 | offline not disabled, offline text gone from the form, sent text claims the account, resend enabled while waiting, wrong network text, no countdown | Killed |
| M21 | failed resend shows nothing on the result screen | Killed (survived in round 1) |
| M22 | result title without `FormTitle` | Killed (survived in round 1) |
| M23 | "Enviado para" shows `email` in place of `sentTo` | Survived, equivalent |
| M24 | `dismissTo('/login')` to `push('/login')` | Killed in round 3 by `route:214` (`router.canGoBack()` is false) |
| M25 | no `KeyboardAvoidingView` behavior | Survived, accepted (not observable in jest) |
| M26..M30 | e-mail not prefilled, step dropped, wrong invalid text, frozen countdown, wrong path | Killed |
| M31 | both fragments share a key | Killed |
| M32 | no wait shown on "Enviar link" | Killed |
| M33 | "Precisa de internet." removed from the result screen | Killed in round 3 by `route:153` |
| M34, M35 | `TextAction` 20 pt, success not announced | Killed |

**Sensor depth**: lightweight plus extra (35 mutations).
**Sensor outcome**: 33 of 35 killed, 1 equivalent (M23), 1 accepted (M25).

Isolation: the scratch worktrees are removed and `git status --porcelain` of the real tree equals the baseline (` M package-lock.json`, ` M package.json` and this report, untracked).

---

## Gate Check

- **Gate command**: `npm run typecheck && npm run lint && npm test`
- **Result**: 3323 passed, 0 failed, 0 skipped (193 suites). Typecheck and lint exit 0.
- **Delta**: +1 test since round 2, +5 since round 1, none removed.

---

## Requirement Traceability Update

| Requirement | New Status |
| ----------- | ---------- |
| PWRESET-01..09 | Verified |

---

## Summary

**Overall**: Ready. Passed on the last of the 3 fix and re-verify iterations allowed.

**Residual risks**:

- A new request invalidates the previous link on the server, so a student who resends and then opens the first e-mail gets "link invalid". The text does not warn about it.
- The server answers 2xx even when the e-mail could not be sent, so the student can wait for a message that never comes. The "Se houver" text is honest, but there is no spam folder hint.
- The zod e-mail rule and the server's `EmailStr` are not identical. A rare address can pass the app and get a 422, which shows the generic failure text.
- The wait only lasts while the screen is open (spec-defined), so leaving and returning allows an immediate new request.
- Not tested on a device: `KeyboardAvoidingView`, the iOS announcement and Android live region on this screen, focus on the result title with TalkBack and VoiceOver.

**UX improvement ideas**:

- U1. Let a different e-mail be sent during the wait, or say under the button that the wait protects against repeated requests. After a 429 the countdown appears twice (message and button).
- U2. A screen reader may repeat the button label every second while it counts down. Check with TalkBack and VoiceOver.
- U3. Add "Confira também a caixa de spam." to the result steps, and warn that a resend cancels the previous link.
