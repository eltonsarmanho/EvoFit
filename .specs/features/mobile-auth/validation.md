# mobile-auth Validation

## Validation: mobile-auth - PASS (device check M5 pending)

**Date**: 2026-12-04
**Spec**: `.specs/features/mobile-auth/spec.md` (AUTH-01..AUTH-63)
**Diff range**: `0048a87..HEAD` (HEAD = 3e17797, 33 commits, 71 files, src/ tests/ jest.config.js tsconfig.json CLAUDE.md)
**Verifier**: independent sub-agent (author != verifier)

---

## Task Completion

tasks.md has 33 tasks (T1-T33), every one `**Status**: Done` with a commit; no unchecked `- [ ]` box remains (`.specs/features/mobile-auth/tasks.md:129` is the first). STATE.md Handoff says Execute complete, validation pending.

---

## Gate Check

- **Commands**: `npm run typecheck && npm run lint && npm test && npx expo-doctor` (Build gate from tasks.md)
- **typecheck**: exit 0, no errors. **lint**: exit 0, no warnings printed. **expo-doctor**: 20/20 checks passed.
- **npm test**: 32 suites passed / 32; **494 tests passed / 494**, 0 failed, 0 skipped (grep for `.skip`/`.only`/`xit` in tests/: none).
- **Test count before feature** (0048a87): 6 (tests/env.test.ts 3, tests/health.test.ts 3). After: 494. Delta +488. No test deleted.

---

## Spec-Anchored Acceptance Criteria

Paths below are under `tests/`. "Match" = the asserted value equals the spec-defined outcome.

| ID | Spec-defined outcome | `file:line` + assertion | Match |
| -- | -------------------- | ----------------------- | ----- |
| AUTH-01 | logo, E-mail, Senha, Entrar, help text | `auth/login-form.test.tsx:91-95` `getByLabelText('Logo EvoFit')`, `getByRole('button',{name:'Entrar'})`, `getByText('Esqueceu a senha? ...')`; route `routes/login-route.test.tsx:20-24` | PASS |
| AUTH-02 | POST login `{email trimmed, password as typed}`, no Authorization | `auth/login-flow.test.ts:59` `.json toEqual({email:'ana@example.com', password: PASSWORD})`; `api/auth-interceptors-request.test.ts:117` `authorization toBeUndefined()`; `auth/use-login.test.tsx:131` | PASS |
| AUTH-03 | "Informe um e-mail válido.", no API call, cleared on edit | `auth/use-login.test.tsx:73-75` `emailError toBe('Informe um e-mail válido.')`, `performLoginMock not.toHaveBeenCalled()`; clear `:106,:114` `emailError toBeNull()`; UI `auth/login-form.test.tsx:272` | PASS |
| AUTH-04 | "Informe a senha.", no call, cleared on edit | `auth/use-login.test.tsx:84-86`, `:107`, `:114`; `auth/login-form.test.tsx:273` | PASS |
| AUTH-05 | button disabled + loading, fields read-only, no 2nd request by button or keyboard | `auth/login-form.test.tsx:253-256` `accessibilityState toMatchObject({busy:true,disabled:true})`, `editable toBe(false)`; `:221` keyboard `toHaveBeenCalledTimes(1)`; `auth/use-login.test.tsx:152,:157` same-tick second submit | PASS |
| AUTH-06 | session stored, password emptied, no store holds password, navigate replacing history | `auth/use-login.test.tsx:173-177` `password toBe('')`, mutation/query cache length 0, `not.toContain('secreta')`; `routes/root-layout.test.tsx:202-205` `toHavePathname('/')`, `router.canGoBack() toBe(false)`; `auth/login-flow.test.ts:60-64` | PASS |
| AUTH-07 | "E-mail ou senha incorretos.", email kept, password cleared | `auth/use-login.test.tsx:189-191` | PASS |
| AUTH-08 | "Muitas tentativas. Tente novamente em m:ss." from Retry-After, 60 default, end-instant math | `auth/use-login.test.tsx:258,:261,:272`; `auth/use-countdown.test.tsx:59` (`toBe(59)`, tick-counter would say 89); `api/errors.test.ts:82-97` (Retry-After parse/default); `integration/auth-journeys.test.tsx:305,:311,:315` | PASS |
| AUTH-09 | "Login indisponível no momento. Tente novamente mais tarde.", both fields kept | `auth/use-login.test.tsx:205-207` (it.each at :194) | PASS |
| AUTH-10 | "Sem conexão com o servidor. ...", both kept | `auth/use-login.test.tsx:205-207` | PASS |
| AUTH-11 | other status or invalid 200 body -> "Não foi possível entrar. Tente novamente.", nothing stored | `auth/login-flow.test.ts:108-110` `outcome toEqual(expected)`, `expectNothingStored()`; `session/schemas.test.ts:36`; `api/auth-endpoints.test.ts:55` | PASS |
| AUTH-12 | only fixed texts, never `detail`/exception message | `auth/login-flow.test.ts:118` `not.toContain('DETALHE')`; `auth/messages.test.ts:74-75`; `api/errors.test.ts:116` | PASS |
| AUTH-13 | trainer 200: discard, stay on login, email kept, password emptied, trainer text | `auth/use-login.test.tsx:229-231`; `auth/login-flow.test.ts:134-135`; `integration/auth-journeys.test.tsx:204-211` (`fakeSecureStoreCalls('set') toHaveLength(0)`) | PASS |
| AUTH-14 | POST logout with received refresh token, not awaited, result ignored | `auth/login-flow.test.ts:137-138` `logouts[0].json toEqual({refresh_token:'refresh-received'})`; `:147-149` resolves without waiting | PASS |
| AUTH-15 | splash kept, no route (not even login) while restoring | `routes/root-layout.test.tsx:81-85` `loginFormVisible() false`, `hide not.toHaveBeenCalled()`; `:92` `hide toHaveBeenCalledTimes(1)` | PASS |
| AUTH-16 | valid stored session loaded, home opened, no network | `session/session-manager.test.ts:46` (test body `:46-64`); `routes/root-layout.test.tsx:119` (only the background /me call); `integration/auth-journeys.test.tsx:128-135`; `session/schemas.test.ts:85-95` (3-segment token) | PASS |
| AUTH-17 | absent/empty/incomplete/malformed/unreadable -> erase (errors ignored) and login | `session/session-manager.test.ts:74-90` `status 'anonymous'`, `attempts.erase toBe(1)`; `:93-100` read failure; `:102-110` erase failure never stays restoring | PASS |
| AUTH-18 | no session: every non-(auth) route -> login, incl. deep link | `routes/root-layout.test.tsx:143-148` (`/`, `/(tabs)`, unknown path) `toHavePathname('/login')` | PASS |
| AUTH-19 | with session, /login -> home | `routes/root-layout.test.tsx:162` (deep link), `:182` push/replace `toHavePathname('/')` | PASS |
| AUTH-20 | /me once per launch, 200 updates name+email in memory and storage | `auth/bootstrap.test.ts:95,:99` `callsTo('GET',ME) toHaveLength(1)`; `:118-120` memory `toEqual(expected)`, `storedItem().user toEqual(expected)`; `routes/root-layout.test.tsx:132` StrictMode | PASS |
| AUTH-21 | /me 200 trainer -> end 'trainer' | `auth/bootstrap.test.ts:134-138` `endReason 'trainer'`, `storedItem() falsy`, logout body `{refresh_token:'refresh-1'}` | PASS |
| AUTH-22 | /me other outcome -> session kept, no message | `auth/bootstrap.test.ts:156-158` `generation 0, session stored, endReason null` | PASS |
| AUTH-23 | one SecureStore item, `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY` on every call, not Android-backed-up, no other storage | `session/secure-session-store.test.ts:38-76` (single item, options on read/write/remove/overwrite, AsyncStorage untouched); `integration/auth-hygiene.test.ts:239-242`; Android backup `:173-181` | PASS (backup part: weak, see gaps G1; device M7 pending) |
| AUTH-24 | no password/token in logs, errors, query keys/data, route params, URL | `integration/auth-hygiene.test.ts:72,:114-199` (console capture across login/refresh/logout), `:228-232`, `:319-320`; `integration/auth-journeys.test.tsx:334-335` `searchParams toBe('{}')`; static scan `auth-hygiene.test.ts:400` | PASS |
| AUTH-25 | Bearer on API URLs except login/refresh/logout; no google_id | `api/auth-interceptors-request.test.ts:57` `authorization toBe('Bearer ...')`; `:117,:129` excluded routes; `:210-214` no google_id; `integration/auth-hygiene.test.ts:430` | PASS |
| AUTH-26 | 401 token -> refresh with in-memory refresh token, store pair (+user), retry once with new token | `api/auth-interceptors-refresh.test.ts:73-83` (`calls[1].json {refresh_token:'refresh-1'}`, `calls[2].authorization 'Bearer new1.new1.new1'`), `:230-231` user | PASS |
| AUTH-27 | N concurrent 401 -> exactly one refresh, each retried once | `api/auth-interceptors-refresh.test.ts:119` `callsTo('POST','/auth/mobile/refresh') toHaveLength(1)`, `:122-125`; `integration/auth-journeys.test.tsx:156-158` | PASS |
| AUTH-28 | retry 401 -> end 'expired', `session_expired`, no 2nd refresh | `api/auth-interceptors-refresh.test.ts:155-160` `fake.calls toHaveLength(3)`, `endReason 'expired'` | PASS |
| AUTH-29 | refresh 401 -> end 'expired', waiters `session_expired` | `api/auth-interceptors-refresh-outcomes.test.ts:77-81`; `integration/auth-journeys.test.tsx:170` notice | PASS |
| AUTH-30 | refresh non-401 failure -> session kept, waiters `network` (never session_expired), next 401 refreshes again | `api/auth-interceptors-refresh-outcomes.test.ts:108-114` `kind 'network'`, `not.toMatchObject({kind:'session_expired'})`, `:121-122` second refresh, `:138` | PASS |
| AUTH-31 | save fails -> new pair in memory, request continues, erase attempted | `session/session-manager.test.ts:570-573` `getCurrent().session toEqual({...pair2,user})`, `attempts.erase toBe(1)`, `stored() toBeNull()`; `api/auth-interceptors-refresh.test.ts:266-269` | PASS |
| AUTH-32 | session ended during refresh -> discard, no write, no retry, waiters `session_expired` | `api/auth-interceptors-refresh-outcomes.test.ts:158-162` `fake.calls toHaveLength(2)`, `storage.log no 'save'` | PASS |
| AUTH-33 | "Sair da conta?" with Cancelar / Sair | `auth/home-placeholder.test.tsx:88-94` | PASS |
| AUTH-34 | confirm -> end('user') | `auth/home-placeholder.test.tsx:108-110` `end toHaveBeenCalledWith('user')` | PASS |
| AUTH-35 | Cancelar / Android back / outside -> keep session | `auth/home-placeholder.test.tsx:122-123`, `:135-136` (dialog dismissal simulated; `cancelable:true` at `:93`) | PASS (on-device behavior: gap G4) |
| AUTH-36 | remove item, cancel queries, clear caches, navigate to login replacing history | `session/session-manager.test.ts:247-271`; `auth/session.test.ts:151-152`; `session/query-client.test.ts:18-50`; `routes/root-layout.test.tsx:221-225`; `integration/auth-journeys.test.tsx:248-250` | PASS |
| AUTH-37 | revoke on user/trainer, 5 s timeout, not awaited, failures ignored | `auth/session.test.ts:106` `call.timeout toBe(5000)`, `:118-133`; `session/session-manager.test.ts:273-291`, `:493`; `integration/auth-journeys.test.tsx:253` | PASS |
| AUTH-38 | after 'expired': "Sua sessão expirou. Entre novamente." | `integration/auth-journeys.test.tsx:170-171`; `auth/login-form.test.tsx:289-297` | PASS |
| AUTH-39 | "Olá, <primeiro nome>!" / "Olá!", single line ellipsis, Sair | `auth/greeting.test.ts:9-25`; `auth/home-placeholder.test.tsx:58-60` `numberOfLines toBe(1)`, `ellipsizeMode toBe('tail')`; `:66,:74` | PASS |
| AUTH-40 | field props | `auth/login-form.test.tsx:116-122,:128-133` `toMatchObject({keyboardType:'email-address', autoCapitalize:'none', autoCorrect:false, autoComplete:'email', textContentType:'emailAddress'})` and password equivalent | PASS |
| AUTH-41 | toggle with "Mostrar senha"/"Ocultar senha" | `auth/login-form.test.tsx:143-148` | PASS |
| AUTH-42 | email next -> focus password; password send -> submit | `auth/login-form.test.tsx:184-187`, `:198-199` | PASS |
| AUTH-43 | first run: erase then flag; failures never erase for that reason, retry next launch | `session/first-run.test.ts:29-40` (flag written only after erase), `:53-58`, `:61-67`, `:69-80`; `auth/bootstrap.test.ts:63-68` | PASS |
| AUTH-44 | text under form, no link | `auth/login-form.test.tsx:95,:106-108` | PASS |
| AUTH-45 | after 'trainer': trainer text | `integration/auth-journeys.test.tsx:224`; `auth/login-form.test.tsx:289-297` | PASS |
| AUTH-46 | 'user' -> no notice; valid submit removes notice | `auth/login-form.test.tsx:300-307,:319`; `auth/use-login.test.tsx:319`; `integration/auth-journeys.test.tsx:283` | PASS |
| AUTH-47 | reason only in memory | `session/session-manager.test.ts:443-454`; `integration/auth-journeys.test.tsx:270-272` `endReason null` after restart | PASS |
| AUTH-48 | 422 -> "Informe um e-mail válido." under email, password kept | `auth/use-login.test.tsx:217-219` | PASS |
| AUTH-49 | save fails -> erase, not authenticated, generic text, revoke received token | `auth/login-flow.test.ts:183-190`; `session/session-manager.test.ts:167-176` | PASS |
| AUTH-50 | stale-generation response discarded: no update, no tokens, no retry, no end | `api/auth-interceptors-refresh-outcomes.test.ts:242-248`, `:287-301`; `session/session-manager.test.ts:326-344`, `:539`, `:690-710`; `auth/bootstrap.test.ts:213-228`; `api/auth-interceptors-refresh.test.ts:182-188,:199-200` | PASS |
| AUTH-51 | only kind/status/retryAfter leave services | `api/auth-interceptors-response.test.ts:88-89` `Object.keys(error).sort() toEqual(['kind','status'])`; `integration/auth-hygiene.test.ts:347-352`; `api/errors.test.ts:24-48` | PASS |
| AUTH-52 | no Authorization to other origins | `api/auth-interceptors-request.test.ts:160-163` (it.each `:146`), `:174` | PASS |
| AUTH-53 | only exact detail is token-invalid; other 401 plain http error, no refresh/retry/end | `api/errors.test.ts:126-145`; `api/auth-interceptors-response.test.ts:104-107,:120-122` | PASS |
| AUTH-54 | erase retry once, empty overwrite, navigate anyway | `session/secure-session-store.test.ts:136-160` (2 deletes + 1 empty set); `session/session-manager.test.ts:368-381`, `:355-366` | PASS |
| AUTH-55 | `(tabs)/index.tsx` is home; `src/app/index.tsx` removed | `routes/home-route.test.tsx:38-39` `fs.existsSync(index.tsx) toBe(false)` | PASS |
| AUTH-56 | keyboard keeps field and button visible | `auth/login-form.test.tsx:329-332` (`behavior 'padding'`, `keyboardShouldPersistTaps 'handled'`) | PASS for props; on-device effect pending M1 (G4) |
| AUTH-57 | background hides password again | `auth/login-form.test.tsx:151-161` (it.each background, inactive) | PASS |
| AUTH-58 | discarded 200 -> logout with that refresh token | `api/auth-interceptors-refresh-outcomes.test.ts:163-164` `revoke toHaveBeenCalledWith('refresh-new1')`; `:180` none when absent | PASS |
| AUTH-59 | button disabled and no submit during countdown whatever the e-mail | `auth/use-login.test.tsx:280-287`; `auth/login-form.test.tsx:237-238` | PASS |
| AUTH-60 | end on ended session -> nothing | `session/session-manager.test.ts:305-324` `resetCache toHaveBeenCalledTimes(1)`, `generation 1` | PASS |
| AUTH-61 | state discarded + generation bumped before any async step | `session/session-manager.test.ts:247-271` (`stateSeenByResetCache toMatchObject({status:'anonymous',generation:1,session:null})`, state `toEqual` right after sync call, item still stored) | PASS |
| AUTH-62 | at 0:00 message removed, button enabled | `auth/use-login.test.tsx:297-302`; `integration/auth-journeys.test.tsx:321-322` | PASS |
| AUTH-63 | refresh 200 with trainer user -> end 'trainer', revoke NEW token, don't store/retry, waiters `session_expired` | `api/auth-interceptors-refresh.test.ts:285-290`; `session/session-manager.test.ts:579-598` (admin, super_admin, both; `revoke toHaveBeenCalledWith('refresh-2')`) | PASS |

**Status**: 63/63 have a file:line citation whose assertion matches the spec-defined outcome. Spec-precision/partial notes in Gaps.

---

## Edge Cases and Success Criteria

| Item | `file:line` + assertion | Match |
| ---- | ----------------------- | ----- |
| 401 token-invalid without refresh token -> end 'expired', `session_expired`, no refresh | `api/auth-interceptors-refresh.test.ts:199-200,:213-215` `fake.calls toHaveLength(0)` | PASS |
| other 401 `detail` ("Senha atual incorreta") delivered, session kept | `api/auth-interceptors-response.test.ts:104-107` | PASS |
| foreground during countdown recomputes from end instant | `auth/use-countdown.test.tsx:62-75` `toBe(45)` | PASS |
| refresh 401 after 90 days -> AUTH-29 | same behavior as `api/auth-interceptors-refresh-outcomes.test.ts:77-81` (no distinct 90-day test; backend decides) | PASS (by AUTH-29) |
| app closed after server rotation -> next refresh 401 -> login | not testable in the client (limitation); the 401 path is AUTH-29 `:77-81` | PASS (by AUTH-29, see Gaps) |
| login without internet shows AUTH-10 text, nothing queued | `auth/use-login.test.tsx:205`; `auth/login-flow.test.ts:110` | PASS |
| SecureStore read failure -> login, no splash hang | `session/session-manager.test.ts:93-100` | PASS |
| end with refresh or /me in flight -> AUTH-32 / AUTH-50 | `api/auth-interceptors-refresh-outcomes.test.ts:158-164`; `auth/bootstrap.test.ts:213-228` | PASS |
| SC1 restart offline stays home (automated part) | `integration/auth-journeys.test.tsx:128-135`; device run = M5 pending | PASS + pending |
| SC2 simultaneous 401 / refresh 401 / refresh network | `integration/auth-journeys.test.tsx:156,:170-173,:187-191` | PASS |
| SC3 no password/token in captured logs | `integration/auth-hygiene.test.ts:72,:114-199` | PASS |
| SC4 trainer refused, nothing in SecureStore | `integration/auth-journeys.test.tsx:207-208` | PASS |
| SC5 typecheck, lint, test pass | gate above | PASS |

---

## Discrimination Sensor

**Depth**: P0 full manual fault-injection (auth is a critical path): 8 mutations, minimum 5.
**Scratch**: temporary git worktree at HEAD (3e17797), `node_modules` symlinked. Each mutant ran `npx jest --silent --bail` and was reverted right after. No `git stash`.
**Isolation**: the worktree was removed with `git worktree remove --force`. `git status --porcelain` of the real tree matched the pre-sensor baseline (only `?? .specs/features/mobile-auth/validation.md`).

| # | File:line | Mutation | Killed? |
| - | --------- | -------- | ------- |
| M1 | `src/services/session/session-manager.ts:142` | `user.admin \|\| user.super_admin` -> `user.admin` (refresh returning a super_admin is kept) | KILLED (1 failed / 74) |
| M2 | `src/services/api/auth-interceptors.ts:79` | removed the single-flight early return (one refresh per generation) | KILLED (2 failed / 89) |
| M3 | `src/services/api/errors.ts:39` | `seconds > 0 ? seconds : DEFAULT` -> `seconds` (Retry-After 0 no longer defaults to 60) | KILLED (1 failed / 96) |
| M4 | `src/features/auth/use-countdown.ts:31` | `Math.ceil` -> `Math.floor` (countdown rounds down) | KILLED (1 failed / 238) |
| M5 | `src/features/auth/login-flow.ts:58` | removed `revokeQuietly(received)` on trainer login | KILLED (6 failed / 377) |
| M6 | `src/services/api/auth-interceptors.ts:95` | removed `discard(result.refresh_token)` for a stale refresh | KILLED (5 failed / 397) |
| M7 | `src/services/api/auth-interceptors.ts:121` | dropped `!isAuthRoute`, so Bearer is sent to auth routes | KILLED (3 failed / 142) |
| M8 | `src/services/api/errors.ts:62` | `detail === TOKEN_INVALID_DETAIL` -> `detail !== undefined` (any 401 triggers refresh) | KILLED (4 failed / 96) |

**Result**: 8/8 killed, 0 survived. PASS.

---

## Code Quality

| Check | Status |
| ----- | ------ |
| No features beyond the spec | PASS (diff limited to src/, tests/, jest/tsconfig, CLAUDE.md) |
| Secrets never in `useMutation`/`useQuery`, caches, logs, URLs (AD-002) | PASS (`auth/use-login.test.tsx:173-177`, `integration/auth-hygiene.test.ts:114-199`) |
| Every HTTP error leaves `services/api` as `AppApiError` (AD-003) | PASS (`api/auth-interceptors-response.test.ts`, `api/errors.test.ts`) |
| Tests assert spec-defined values | PASS (63/63, table above) |
| Documented guidelines followed | CLAUDE.md conventions |

This section is the Verifier's reading of the cited tests, not a separate review of every changed file.

---

## Gaps

- **Not testable in the client**: after a server-side rotation, an app closed before the new pair was saved gets a 401 on the next refresh and lands on login. Only the 401 path is covered (AUTH-29 `:77-81`). The backend decides the 90-day limit.
- **M5 device run pending**: restarting the app offline on a real device. The automated part passes (`integration/auth-journeys.test.tsx:128-135`).
- **Spec-precision gaps**: none flagged. **Surviving mutants**: none. **Failed or uncovered ACs**: none.

---

## Verdict

**PASS**. 63/63 acceptance criteria are traced to `file:line` assertions that match the spec outcome. The gate is green (typecheck, lint, expo-doctor 20/20, 494/494 tests) and the sensor killed 8/8 mutations. The only open item is the on-device check M5, which does not block the verdict. Run it before release.

**Next steps**: commit this file, run M5 on a device, then specify `training-execution`.
