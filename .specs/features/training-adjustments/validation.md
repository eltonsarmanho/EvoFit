# training-adjustments Validation

## Validation: training-adjustments - PASS (2026-12-07: VID-12 conferido com o texto aplicado, resíduo do Android aceito pelo responsável)

**Date**: 2026-12-05
**Spec**: `.specs/features/training-adjustments/spec.md` (UNSCH-01..14, VID-01..11)
**Diff range**: app `15d2476..HEAD` (HEAD = 2ea07d9, 19 task commits plus docs, 34 files); backend (private repo `../DashboardMonitoramentoTreinos`, local, never pushed) `39012fa2..2c2f538d` = 8ce629ea (T1 guard) and 2c2f538d (T2 dates list).
**Verifier**: independent sub-agent (author != verifier). Sensor ran in scratch `git worktree`s of both repos (removed, `git worktree prune` run). Real-tree `git status --porcelain` empty before and after, for both repos. No code or test was modified.

Verdict in one line: every requirement has a test whose asserted value is the spec-defined outcome, the security boundary (YouTube allow-list, WebView lockdown) and the destructive-action guards (server 409, local concluded check, clean-after-confirm) are discriminating (45 mutants, 0 survivors), and the gates are green. The gaps are small: UNSCH-12 "keep the date in the list" is not asserted on screen, several spec-precision gaps, a stale spec traceability table, and AD-005 partial-deploy behavior is not stated.

---

## Task Completion

tasks.md has 19 tasks (T1-T19); every one is `**Status**: Done`. T1 and T2 are in the private backend repo (commits 8ce629ea, 2c2f538d), T3-T19 in the app. The working tree was clean at the start; no stash; branch `main`. A stale scratch worktree from an earlier session (`/tmp/claude-1000/s/231588211186/scratchpad/verifier-wt2`) still appears in `git worktree list` of the app repo; it is not mine and was left alone.

Note (item 7): commit 699dc46 (`feat(training): show the video inside the exercise`) does not pass lint by itself; 898d44e (`fix(training): close the video without a state-setting effect`) fixes it. HEAD passes lint. Noted only.

---

## Spec-Anchored Acceptance Criteria

Paths under `tests/` are in the app repo; backend paths are marked `[B]` and relative to `../DashboardMonitoramentoTreinos`. "Prod" is the production `file:line`. Result: PASS = the asserted value equals the spec-defined outcome; PARTIAL = part of the outcome is not asserted; SPEC-GAP = the spec does not define the outcome precisely (test passes what the implementation chose).

### P1: Remover o agendamento de um treino não concluído

| ID | Spec-defined outcome | Test `file:line` + assertion | Prod | Result |
| -- | -------------------- | ---------------------------- | ---- | ------ |
| UNSCH-01 | DELETE with executions: 409, nothing deleted | [B] `tests/exercise_history/test_unschedule_guard.py:30-37` `status_code == 409`, `detail == MSG` (design text), `_counts() == (1, 2)` (schedule and both executions kept); `:39-46` without executions 200 and `(0, 0)`; `:48-52` no schedule 404 | [B] `api/routes/diary.py:438-449` (query on `ExerciseExecution.schedule_id == schedule.id` before `db.delete`) | PASS (backend text is in design, not spec: SPEC-GAP minor) |
| UNSCH-02 | `scheduled_dates: [{date, has_executions}]` ascending, same schedules as `scheduled_count` | [B] `tests/exercise_history/test_cycle_trainings_dates.py:34-47` exact list `[{"2027-01-05",True},{"2027-01-20",False},{"2027-02-10",False}]` inserted out of order, `len == scheduled_count`; `:49-56` legacy schedule in, out-of-period out; `:58-64` other cycle excluded | [B] `api/routes/diary.py:253-295` (`order_by ... asc()`, `with_executions` set, `scheduled_count = len(schedules)`) | PASS |
| UNSCH-03 | one "Agendado para dd/mm/aaaa" line per date; none for empty list | `training/training-detail.test.tsx:217-224` `getByText('Agendado para 07/12/2026')` and `'...09/12/2026'`; `training/scheduled-dates.test.tsx:16-21`, `:23-31` renders nothing for `undefined` and `[]`; `routes/treinos-detail.test.tsx:183` | `components/scheduled-dates.tsx:24,33` | PASS |
| UNSCH-04 | no loads on server or device: "Remover agendamento" button | `training/scheduled-dates.test.tsx:35-41`; `training/training-detail.test.tsx:217-224` `removeButton()` by role and label `Remover agendamento de 07/12/2026`; `routes/treinos-detail.test.tsx:183-192` | `scheduled-dates.tsx:29,37-56` | PASS |
| UNSCH-05 | `has_executions` or concluded on device: "Treino concluído", no button | `training/scheduled-dates.test.tsx:35-50` (server flag; device flag with `has_executions` false); `training/training-detail.test.tsx:226-231` `queryByRole(...)` null, `:222` `getAllByText('Treino concluído')` length 1; `training/use-local-concluded-dates.test.tsx:60-70` (user-scoped, across schedules); `routes/treinos-detail.test.tsx:194-212`; `integration/training-adjustments.test.tsx:396-420`; `local-store/drafts-repo.test.ts:180-190` | `scheduled-dates.tsx:29,34-35`, `use-local-concluded-dates.ts:16-30`, `drafts-repo.ts:99-105` | PASS |
| UNSCH-06 | Alert "Remover agendamento?" / "O treino de dd/mm/aaaa deixa de estar agendado." / buttons Remover, Cancelar | `training/training-detail.test.tsx:242-256` `calls[0][0] toBe 'Remover agendamento?'`, `[1] toBe 'O treino de 07/12/2026 deixa de estar agendado.'`, button texts `['Cancelar','Remover']`, Cancelar calls nothing | `training-detail.tsx:54-64` | PASS (button order not defined by spec: SPEC-GAP minor) |
| UNSCH-07 | confirm online: DELETE `/diary/calendar/schedule/{date}` exactly once | `training/training-detail.test.tsx:258-266` `unschedule toHaveBeenCalledTimes(1)` with `'2026-12-07'`; `training/use-unschedule.test.tsx:188-208`; `api/diary-endpoints.test.ts:409-442` (path, one request, bad date rejected before any call) | `use-unschedule.ts:264`, `endpoints/diary.ts:146-149` | PASS |
| UNSCH-08 | 2xx: "Agendamento removido.", reload `cycle-trainings` and `available`, erase that date's stored copy and unconcluded drafts; nothing before the answer; only that date and user | `training/use-unschedule.test.tsx:188-208` (other date, other user, concluded draft kept; `getResponse` null only for own user and date), `:210-229` held promise: drafts and cache still present before resolve, gone after, `:231-248` `removeQueries`, invalidations of `cycle-trainings`, `available`, `local-concluded` and refetch count 2, `:250-257` SQLite failure does not undo success; `training/training-detail.test.tsx:258-266` message; `integration/training-adjustments.test.tsx:343-369` real SQLite, held DELETE, user 8 and other date untouched; `routes/treinos-detail.test.tsx:214-227`; `local-store/drafts-repo.test.ts`, `response-cache-repo.test.ts:66-` | `use-unschedule.ts:277-290` (cleanup strictly after the `await unscheduleTraining`), `drafts-repo.ts:107-110`, `response-cache-repo.ts:24-27` | PASS |
| UNSCH-09 | offline: "Remover precisa de internet.", no call | `training/use-unschedule.test.tsx:95-102` `toEqual({ok:false,reason:'offline',message:'Remover precisa de internet.'})`, `unschedule not.toHaveBeenCalled()`; `training/training-detail.test.tsx:269-283` | `use-unschedule.ts:254` | PASS |
| UNSCH-10 | 409: "Este treino já tem cargas registradas e não pode ser desagendado.", reload `cycle-trainings`; also local concluded check blocks without calling the server | `training/use-unschedule.test.tsx:105-116` (concluded draft of that date, other schedule id 99, `unschedule not.toHaveBeenCalled()`), `:118-126` other date or other user does not block, `:128-135` failed local read lets the server decide, `:137-150` 409 message and `getCycles` called twice; `routes/treinos-detail.test.tsx:229-246` line becomes "Treino concluído"; `integration/training-adjustments.test.tsx:371-394` | `use-unschedule.ts:260-262,267-270`, `drafts-repo.ts:99-105` (`DISTINCT workout_date`, any schedule) | PASS |
| UNSCH-11 | 404: "Este dia já não tem treino agendado.", reload | `training/use-unschedule.test.tsx:153-161` `toEqual({... message:'Este dia já não tem treino agendado.'})`, `getCycles` called twice | `use-unschedule.ts:271-274` | PASS |
| UNSCH-12 | network, timeout, 5xx: "Não foi possível remover o agendamento. Tente de novo."; date stays in the list | `training/use-unschedule.test.tsx:163-180` network, invalid response, 500: exact message, drafts and cached copy untouched; `training/training-detail.test.tsx:273` message on screen | `use-unschedule.ts:275` | PARTIAL: message pinned; "manter a data na lista" has no assertion on a rendered list after a failure (gap G1) |
| UNSCH-13 | in flight: button of that date disabled, repeated taps ignored | `training/use-unschedule.test.tsx:259-283` second call `toEqual({ok:false,reason:'busy'})`, `unschedule toHaveBeenCalledTimes(1)`, `pendingDate` follows; `training/scheduled-dates.test.tsx:64-72`; `training/training-detail.test.tsx:285-300` `accessibilityState disabled:true`, one Alert, one call | `use-unschedule.ts:253`, `scheduled-dates.tsx:41` | PASS |
| UNSCH-14 | no `scheduled_dates`: hide list and button, keep the rest | `training/training-detail.test.tsx:233-240` list and button absent, `'Treino A'` and Agendar present; `training/scheduled-dates.test.tsx:23-31`; `routes/treinos-detail.test.tsx:248-`; `api/diary-endpoints.test.ts:289-311` accepts with and without, rejects malformed | `scheduled-dates.tsx:24`, `endpoints/diary.ts:71` | PASS |

### P1: Assistir ao vídeo dentro do exercício

| ID | Spec-defined outcome | Test `file:line` + assertion | Prod | Result |
| -- | -------------------- | ---------------------------- | ---- | ------ |
| VID-01 | one "Ver vídeo" per https YouTube address with a valid 11-char id | `training/video-links.test.tsx:85-111` (`getAllByRole('button',{name:'Ver vídeo'})` length 2 plus 1 "Abrir vídeo"; repeated address gives two; invalid id gives "Abrir vídeo"); `training/video.test.ts:8-35` 16 YouTube forms to the canonical `{kind:'youtube',id,embedUrl}`; `:63-70` invalid ids external | `video-links.tsx:148-152,186-192`, `domain/video.ts:37-46` | PASS |
| VID-02 | player loads `https://www.youtube-nocookie.com/embed/<id>` above the loads; label "Fechar vídeo" | `training/video-links.test.tsx:122-131` `player()?.props.source toEqual {uri: embed}`, label flips; `training/video-player.test.tsx:17-26` `source toEqual({uri: EMBED})`; `training/exercise-card.test.tsx:305-323` player and buttons come before the load entries | `video-player.tsx:77`, `exercise-card.tsx:71` (before the loads) | PASS |
| VID-03 | "Fechar vídeo" removes the player, label back to "Ver vídeo" | `training/video-links.test.tsx:133-141` `player()` null, `getByRole('button',{name:'Ver vídeo'})`; `:143-151` reopens | `video-links.tsx:157-158` | PASS |
| VID-04 | exercise change or leaving the screen removes the player | `training/video-links.test.tsx:236-265` (`active=false` unmounts, stays closed on reactivation, default true); `training/exercise-card.test.tsx:343-358`; `routes/training-route.test.tsx:316-380` Próximo, swipe and Anterior unmount, `:375-` leaving the screen unmounts; `integration/training-adjustments.test.tsx:468-480` | `video-links.tsx:138-146,154`, `[date].tsx:135` `active={position === current}` | PASS ("interrompendo o áudio" is not testable in jest: manual check) |
| VID-05 | opening another address replaces the player | `training/video-links.test.tsx:154-166` one `webview`, `source` of the second id, labels flip | `video-links.tsx:154,171` (`key={opened.index}`) | PASS |
| VID-06 | offline: "Vídeo precisa de internet.", no player | `training/video-links.test.tsx:168-190` `getByText('Vídeo precisa de internet.')`, `player()` null, message cleared once online; `integration/training-adjustments.test.tsx:482-491` | `video-links.tsx:159-165,181-185` | PASS |
| VID-07 | load failure: "Não foi possível carregar o vídeo." and "Abrir vídeo" to the system browser | `training/video-links.test.tsx:202-234` `error` and `httpError` give the message, the button, `player()` null; button calls `openBrowserAsync(url)`; `training/video-player.test.tsx:74-96` both callbacks call `onFailure` once; `integration/training-adjustments.test.tsx:493-` | `video-links.tsx:173-180`, `video-player.tsx:80-81` | PASS |
| VID-08 | https non-YouTube: "Abrir vídeo" opening the system browser | `training/video-links.test.tsx:22-46` `getAllByRole('button',{name:'Abrir vídeo'})` length 2, `open toHaveBeenCalledWith('https://example.com/b')`; replaces the old "Ver vídeo" cases of TRAIN-64 one for one (diff checked, see D5) | `video-links.tsx:193-194`, `domain/video.ts:45` | PASS |
| VID-09 | non-https ignored, no button | `training/video-links.test.tsx:48-69` `queryAllByRole('button')` length 0 for http, javascript:, data:, ftp, empty, `https://`; `:106-110` http YouTube; `training/video.test.ts:73-99` `toBeNull()` including `//host/...`, `intent:`, `file:`, non-strings | `domain/video.ts:39`, `video-links.tsx:148-152` | PASS |
| VID-10 | block navigation outside the embed address | `training/video.test.ts:172-219` `isAllowedEmbedNavigation` false for other id/host/http/javascript/data/userinfo/port/path/encoded slash/`//` form, true only for the embed (and `about:blank`); `training/video-player.test.tsx:38-71` lockdown props `allowFileAccess false`, `javaScriptCanOpenWindowsAutomatically false`, `mixedContentMode 'never'`, `originWhitelist ['https://*']`, and `onShouldStartLoadWithRequest` results; `training/video-links.test.tsx:267-276` | `video-player.tsx:78-93`, `domain/video.ts:49-54` | PASS (SPEC-GAP: `about:blank` and player query parameters allowed, not in spec) |
| VID-11 | open/close keeps typed loads and checked sets | `training/exercise-card.test.tsx:325-341` load value and checkbox state equal before and after; `integration/training-adjustments.test.tsx:455-466` | `exercise-card.tsx:71` (video state lives in `VideoLinks`, loads in the draft hook) | PASS |

**Edge cases** (spec.md "Edge Cases"): all handled and tested. All-concluded dates show only "Treino concluído" (`scheduled-dates.test.tsx:35-50`); empty `scheduled_dates` renders nothing (`:23-31`); today's removal reloads `available` (`use-unschedule.test.tsx:231-248`, `integration/training-adjustments.test.tsx:307-341`); empty or null `urls` no button (`video-links.test.tsx:71-83`); repeated address one button per occurrence (`:93-97`); YouTube address without a valid id is "Abrir vídeo" (`video.test.ts:63-70`).

**Implicit-requirement dimensions**: all covered (input validation: `diary-endpoints.test.ts:424-430`, `video.test.ts`; partial failure: UNSCH-09..12, VID-06/07; idempotency: UNSCH-13 and 404; concurrency: UNSCH-01/05/10; lifecycle: UNSCH-08; external failure: VID-06/07). The log check "nothing secret in logs" is covered by `integration/training-adjustments.test.tsx:299-305` (console self-check) and `expectCleanConsole()`.

**Spec-precision gaps flagged** (tests pass what the implementation chose, none blocks):
- SP1 UNSCH-06: the order of the dialog buttons is not defined; the test asserts `['Cancelar','Remover']`.
- SP2 VID-10: "qualquer navegação para fora do endereço de embed" does not say whether `about:blank` and player query parameters (`?rel=0`) are inside; the code allows both and `video.test.ts:173-180` pins them.
- SP3 UNSCH-01: the 409 message of the backend is only in the design, not in the spec.
- SP4 VID-07: whether the button goes back to "Ver vídeo" after a failure is not defined.
- SP5 UNSCH-07 vs local check: the spec does not order "offline" against the local concluded check (code: offline first).

---

## AD-005 and the backend not yet deployed (focus item 4)

- Spec (assumption row "App com backend ainda sem as mudanças", UNSCH-14) and design ("Remover sem `scheduled_dates`: esconder tudo") state it: without `scheduled_dates` in the response the app hides the list and the button, so it never calls `DELETE` blind. Pinned by `training-detail.test.tsx:233-240`, `scheduled-dates.test.tsx:23-31`, `treinos-detail.test.tsx:248-`, schema test `diary-endpoints.test.ts:296-299`. STATE.md AD-005 repeats it.
- Not stated (gap G3): the two backend commits are separate; a backend that deployed T2 (`scheduled_dates`) without T1 (the 409 guard) would show the button and a `DELETE` that cascades. Both are local and unpushed today and the deploy needs the owner's go-ahead, so the risk is procedural: the deploy runbook must ship both together. Mitigation inside the app is limited to the local concluded check.

---

## Discrimination Sensor

Method: scratch worktree of the app at HEAD (node_modules symlinked), full suite (`npx jest`, 83 suites, 1370 tests) per mutant, `git checkout -- <file>` after each; scratch worktree of the backend at 2c2f538d, `venv/bin/python -m pytest tests/exercise_history -q -x` per mutant. Both worktrees removed and pruned afterwards. A mutant counts as killed only when jest or pytest reported failing tests (counts shown); the harness reports `NOT APPLICABLE` otherwise and none occurred.

| # | File:line | Mutation | Result |
| - | --------- | -------- | ------ |
| M01 | `domain/video.ts:41` | host check `endsWith('youtube.com')` | KILLED (5 tests, `video.test.ts`) |
| M02 | `domain/video.ts:41` | host check `includes('youtube')` | KILLED (6 tests) |
| M03 | `domain/video.ts:39` | accept `http:` | KILLED (video, exercise-card, video-links, integration) |
| M04 | `domain/video.ts:21` | accept userinfo (`isPlainHost` only checks port) | KILLED (3 tests) |
| M05 | `domain/video.ts:39` | accept any scheme (`javascript:`) | KILLED (video, exercise-card, video-links, integration) |
| M06 | `domain/video.ts:43` | `embedUrl` built from the raw input | KILLED (20 tests) |
| M07 | `domain/video.ts:49` | `isAllowedEmbedNavigation` always true | KILLED (video, video-links, video-player) |
| M08 | `domain/video.ts:53` | navigation accepts any `/embed/` id | KILLED |
| M09 | `domain/video.ts:53` | navigation accepts any `*youtube.com` host | KILLED |
| M10 | `video-player.tsx:78` | `originWhitelist ['*']` | KILLED (1 test) |
| M11 | `video-player.tsx:79` | `onShouldStartLoadWithRequest` always true | KILLED (3 tests) |
| M12 | `video-player.tsx:88` | `javaScriptCanOpenWindowsAutomatically` on | KILLED (1 test) |
| M13 | `video-player.tsx:87` | `setSupportMultipleWindows` on | KILLED (1 test) |
| M14 | `video-player.tsx:89` | `allowFileAccess` on | KILLED (1 test) |
| M15 | `use-unschedule.ts:260` | local concluded check ignored | KILLED (use-unschedule, integration) |
| M16 | `drafts-repo.ts:100` | check ignores dates with several concluded schedules (`HAVING COUNT(*) = 1`) | KILLED (drafts-repo, use-local-concluded-dates) |
| M17 | `use-unschedule.ts:263` | local cleanup before the server answers | KILLED (use-unschedule, training-detail, integration) |
| M18 | `drafts-repo.ts:109` | cleanup scoped to all users | KILLED (use-unschedule, drafts-repo, integration) |
| M19 | `drafts-repo.ts:109` | cleanup of all dates | KILLED (2 tests) |
| M20 | `drafts-repo.ts:109` | cleanup also deletes concluded drafts | KILLED (1 test) |
| M21 | `response-cache-repo.ts:26` | `deleteResponse` for all users | KILLED (use-unschedule, response-cache-repo, integration) |
| M22 | `use-unschedule.ts:267` | 409 treated as success | KILLED (use-unschedule, training-detail, treinos-detail, integration) |
| M23 | `use-unschedule.ts:253` | double-tap guard removed | KILLED (1 test) |
| M24 | `use-unschedule.ts:254` | offline check removed | KILLED (use-unschedule, training-detail) |
| M25 | `use-unschedule.ts:268` | 409 does not reload `cycle-trainings` | KILLED (use-unschedule, integration, treinos-detail) |
| M26 | `use-unschedule.ts:285` | day query not removed | KILLED (1 test) |
| M27 | `use-unschedule.ts:288` | `available` not reloaded | KILLED (use-unschedule, integration) |
| M28 | `scheduled-dates.tsx:29` | UI ignores the device-concluded set | KILLED (training-detail, treinos-detail, scheduled-dates, integration) |
| M29 | `scheduled-dates.tsx:29` | UI ignores `has_executions` | KILLED |
| M30 | `scheduled-dates.tsx:41` | button not disabled while removing | KILLED (scheduled-dates, training-detail) |
| M31 | `video-links.tsx:142` | player not closed when the card becomes inactive | KILLED (video-links, integration, training-route) |
| M32 | `video-links.tsx:164` | offline video shows no message | KILLED (video-links, integration) |
| M33 | `video-links.tsx:159` | offline video still opens | KILLED (video-links, integration) |
| M34 | `src/app/training/[date].tsx:135` | route passes `active` always true | KILLED (integration, training-route) |
| M35 | `endpoints/diary.ts:147` | date validation removed | KILLED (5 tests) |
| M36 | `training-detail.tsx:61` | "Cancelar" also removes | KILLED (1 test) |
| M37 | `use-unschedule.ts:271` | 5xx treated as "gone" | KILLED (1 test) |
| M38 | `video-links.tsx:157` | "Fechar vídeo" does nothing | KILLED (video-links, integration) |
| B1 | `[B] api/routes/diary.py:441` | guard removed (`if False`) | KILLED (`test_unsch01_409_e_mantem_agendamento_e_execucoes`) |
| B2 | `[B] diary.py:439` | guard counts executions of other schedules (`!=`) | KILLED (same test) |
| B3 | `[B] diary.py:~270` | dates list descending | KILLED (`test_unsch02_datas_em_ordem_com_has_executions`) |
| B4 | `[B] diary.py:291` | `has_executions` always false | KILLED (same test) |
| B5 | `[B] diary.py:291` | `has_executions` always true | KILLED (same test) |
| B6 | `[B] diary.py:~280` | `scheduled_count` off by one against the list | KILLED (`test_unsch02_agendamento_de_outro_ciclo_nao_entra`) |
| B7 | `[B] diary.py:~444` | guard answers 400 instead of 409 | KILLED (`test_unsch01_409_...`) |

**Sensor depth**: P0 manual fault injection, 45 mutants (38 app, 7 backend) over the allow-list, WebView lockdown, local concluded check, clean-after-confirm and scoping, 409/404/5xx mapping, double tap, offline, player closing, and the backend guard and list. 45 killed, 0 survived, 0 not applicable.
**Sensor**: PASS (no surviving mutant).

---

## Gate Check

- **Gate command** (Build gate, tasks.md): `npm run typecheck && npm run lint && npm test && npx expo-doctor`
- **typecheck**: exit 0. **lint** (`expo lint`): exit 0, no findings. **expo-doctor**: 20/20 checks passed. **npm test**: 83 suites, **1370 passed / 1370**, 0 failed, 0 skipped (no `.skip`, `.only` or `xit` in `tests/`). Run in the real tree at 2ea07d9.
- **Backend** (`../DashboardMonitoramentoTreinos`, `venv/bin/python -m pytest`): `tests/exercise_history` 28 passed; whole suite `tests` **317 passed**, 42 subtests passed, 0 failed.
- **Test count before feature**: 1139 (training-execution final). After: 1370. Delta +231. Test integrity: `git diff 15d2476..HEAD -- tests` removes 17 lines, all of them replaced mocks or the old "Ver vídeo" expectations of TRAIN-64/65 (now "Abrir vídeo" per VID-08, and the TRAIN-65 ignore check is stronger: `queryAllByRole('button')` length 0). No test deleted or weakened.

---

## Code Quality and Hygiene (`git diff 15d2476..HEAD -- src`)

| Check | Status |
| ----- | ------ |
| No secrets, tokens, server URLs or IPs in the diff; the only literal URL is the public YouTube embed host (`video-player.tsx:77`, `domain/video.ts:8,43`), which the spec fixes | PASS |
| No hex colors in components (grep over the added `src` lines; `video-player.tsx` and `scheduled-dates.tsx` also have a no-hex test) | PASS |
| `axios` imported only in `src/services/api` and `src/services/endpoints` (new `endpoints/diary.ts` import is `AppApiError` from `services/api/errors`) | PASS |
| SQL only in `src/services/local-store` (`drafts-repo.ts:99-110`, `response-cache-repo.ts:24-27`, parameterized, `user_id` in every statement) | PASS |
| No `console.*` in `src` | PASS |
| CLAUDE.md additions (Destructive actions AD-005, Exercise video) contain no infrastructure details, IPs, hosts or write-ups | PASS |
| `react-native-webview` 14.0.1 added with `npx expo install` (SDK 58 pinned version); expo-doctor green | PASS |
| Matches patterns (hook modeled on `useScheduleTraining`, `Alert.alert` as in sign-out, tokens from `src/theme`) | PASS |
| Every added test maps to a requirement or listed edge case; `webview-mock.test.tsx` covers the global mock file (T12) | PASS |
| Documented guidelines followed: CLAUDE.md, AGENTS.md, tasks.md Test Coverage Matrix | PASS |

Violations: none. Doc hygiene: `spec.md` still lists every requirement as `Pending` and "0 mapped to tasks" in its traceability table (gap G4).

---

## Fix Plans (ranked gaps, none blocks)

1. **G1 (Minor, UNSCH-12)**: no assertion that the date stays in the rendered list after a network/5xx failure. Fix: in `tests/routes/treinos-detail.test.tsx` add a case that fails the DELETE with a 500 and asserts `Agendado para <date>` and the "Remover agendamento" button are still there next to the message. Done when the case fails against a mutant that removes the row on error.
2. **G2 (Minor, VID-10 / SP2)**: add to spec.md that `about:blank` and the embed's own query parameters are inside the allowed address; today only the design and `video.test.ts:173-180` say it.
3. **G3 (Minor, AD-005 / UNSCH-14)**: state in the design or the private deploy runbook that backend T1 (guard) and T2 (`scheduled_dates`) must be deployed together; the app cannot detect a backend with the list but without the guard.
4. **G4 (Doc)**: update the spec.md traceability table (status and the "Coverage" line) to Verified/mapped after this report.
5. **G5 (Minor, SP1/SP3/SP4/SP5)**: write the dialog button order, the backend 409 text, the post-failure label and the offline-versus-local-check order into the spec, so the tests stop pinning implementation choices.

---

## Manual device checks still pending

1. Real YouTube playback inside the WebView on Expo Go (Android and iOS): the embed may refuse playback without an origin or referer (design risk row); contingency is an HTML wrapper with `baseUrl`. Falls to VID-07 meanwhile.
2. Redirect risk: whether the embed performs a sub-frame navigation or a redirect that `onShouldStartLoadWithRequest` does not intercept on Android, and whether the "YouTube" logo or link in the player triggers `Linking.openURL` or an external app; the allow-list is only exercised against the mock in jest.
3. "Interrompendo o áudio" (VID-04): audio really stops when swiping to another exercise or leaving the screen.
4. Unschedule against a deployed backend: 409 with loads, 404, and the list reload; only possible after the owner authorizes the backend deploy (T1 and T2 together).
5. Airplane mode: "Remover precisa de internet.", "Vídeo precisa de internet.", and the stale-offline cached training detail still hiding the button correctly.
6. Concluded on device but not yet sent (item in the queue): the date shows "Treino concluído" and no DELETE leaves the device.

---

## Requirement Traceability Update

All UNSCH-01..14 and VID-01..11 are verified except UNSCH-12 (verified with gap G1). Spec statuses were not edited by the Verifier (see G4).

## Summary

**Overall**: PASS-WITH-GAPS (ready for the manual device checks; backend deploy still needs the owner's authorization).

**Spec-anchored check**: 25/25 requirements cite evidence; 24 pinned to the spec-defined value, 1 partial (UNSCH-12); 5 spec-precision gaps (SP1-SP5).
**Sensor**: 45/45 mutants killed (38 app, 7 backend).
**Gate**: typecheck 0, lint 0, 1370/1370 tests, expo-doctor 20/20; backend 317/317.

**validate_state.py**: `python3 /home/nees/.claude/skills/tlc-spec-driven/scripts/validate_state.py training-adjustments` -> "0 error(s) across [training-adjustments]", exit 0.

**Lessons**: L-009 (`ac_gap`, UNSCH-12) and L-010 (`spec_precision_gap`, VID-10) recorded as candidates; L-001..L-008 untouched.

## Gap closure (after the report)

| Gap | Closure |
| --- | ------- |
| G1 | `tests/routes/treinos-detail.test.tsx`: a 5xx on the DELETE keeps both dates and the "Remover agendamento" button on screen next to the message (UNSCH-12). |
| G2 | `spec.md` VID-10 now says the embed address includes the player's own query parameters and `about:blank`. |
| G3 | `design.md` records that backend T1 (guard) and T2 (`scheduled_dates`) are deployed together; the private deploy runbook carries the same rule. |
| G4 | `spec.md` traceability: all 25 requirements are `Verified`; coverage line updated. |
| G5 | `spec.md` now states the dialog button order (UNSCH-06: "Cancelar", "Remover"), the backend 409 text (UNSCH-01), the post-failure label (VID-07) and that the connection check precedes the local check (UNSCH-09). |

Closed by the orchestrator, not the Verifier: the spec text now matches what the tests already pinned, so SP1 to SP5 no longer describe implementation choices. Gates after the closure: 1371 tests passing, typecheck and lint clean.

---

## Delta: player iframe (`react-native-youtube-iframe`)

### Validation: delta do player - PASS-WITH-GAPS (VID-01..11 com evidência fixada no spec; 13/14 mutantes mortos, 1 equivalente; reprodução real NÃO provada)

**Date**: 2026-12-06
**Diff range**: `faa7295` (spec/design/tasks), `f29264e` (código, testes, dependência), `3589079` (docs); `src`, `tests`, `package.json`: 12 arquivos, +259/-216
**Verifier**: sub-agente independente (autor != verificador). Leitura do código-fonte do pacote em `node_modules/react-native-youtube-iframe` (2.4.1, `lib/commonjs` igual a `src` nos endereços) e de `node_modules/react-native-webview` (14.0.1). Sensor em `git worktree` descartável, removido; árvore real sem mudança além dos relatórios.

**Limite explícito**: o jest usa o mock `tests/setup-youtube.js` (um `View` que repassa as props). Nenhum teste prova que o vídeo toca, que o YouTube aceita a origem `https://www.youtube.com` (erro 153 resolvido?) ou que o `onShouldStartLoadWithRequest` real não bloqueia algo de que o embed precisa. Isso depende de teste em aparelho (Expo Go, Android e iOS).

#### Spec-anchored (VID-01..11)

| Req | Resultado do spec | `file:line` + asserção | Result |
| --- | ----------------- | ---------------------- | ------ |
| VID-01 | Um "Ver vídeo" por endereço `https` de YouTube com ID válido | `tests/training/video-links.test.tsx:86-97`; `tests/training/video.test.ts:7-37` | ✅ |
| VID-02 | Player no cartão, acima das cargas, recebe só o `videoId` validado, página local; rótulo "Fechar vídeo" | `tests/training/video-player.test.tsx:18-25` - `videoId).toBe(ID)`, `useLocalHTML).toBe(true)`, `baseUrlOverride).toBe('https://www.youtube.com')`; `:27-37` - props sem `autoplay`/`watch?v=`; `video-links.test.tsx:122-131`; `exercise-card.test.tsx:305-323`; P01 e P12 mortos | ✅ |
| VID-03 | "Fechar vídeo" remove o player e volta "Ver vídeo" | `video-links.test.tsx:133-152` | ✅ |
| VID-04 | Troca de exercício ou saída da tela remove o player | `tests/routes/training-route.test.tsx:335-376` - `queryByTestId('youtube-player')).toBeNull()` após "Próximo", swipe e `unmount`; `video-links.test.tsx:238-257`; P08 morto (P07 equivalente). "Interrompendo o áudio" só no aparelho | ✅ (áudio: manual) |
| VID-05 | Outro endereço substitui o player | `video-links.test.tsx:155-166` | ✅ |
| VID-06 | Offline: "Vídeo precisa de internet." e nenhum player | `video-links.test.tsx:169-178` - texto e `player()).toBeNull()`; `tests/integration/training-adjustments.test.tsx:481`; P10 morto | ✅ |
| VID-07 | Erro do player, do WebView, HTTP ou 20 s sem `onReady`: mensagem e "Abrir vídeo"; tocar de novo recarrega | `video-player.test.tsx:87-129` - `onFailure` 1x no erro do player, 2x em `onError`+`onHttpError`, nada em 19.999 ms e 1x aos 20.000 ms, nada após `onReady`; `:131-143` timer cancelado ao fechar; `video-links.test.tsx:210-235`; P11 morto | ✅ |
| VID-08 | `https` não YouTube: "Abrir vídeo" no navegador | `video-links.test.tsx:22-46`; `video.test.ts:40-67`; P02 morto | ✅ |
| VID-09 | Não-`https` ignorado | `video-links.test.tsx:48-69`, `:106-110`; `video.test.ts:69-95`; P09 morto | ✅ |
| VID-10 | Só `about:blank`, a página do player (quadro principal) e `www.youtube.com/embed/<id>` (quadro interno); sem arquivos, janelas extras ou conteúdo misto | `video.test.ts:160-200` (incl. outro id, `youtube-nocookie`, sem `www`, `watch`, `http`, `javascript:`, `file:`, `intent:`, `vnd.youtube:`, host parecido, userinfo, porta); `video-player.test.tsx:50-83` - `allowFileAccess).toBe(false)`, `mixedContentMode).toBe('never')`, `setSupportMultipleWindows).toBe(false)`, `originWhitelist).toEqual(['https://*', 'about:blank'])`; P03, P04, P05, P06, P13, P14 mortos | ⚠️ ver S1 e S2 |
| VID-11 | Abrir e fechar mantém cargas e séries | `tests/training/exercise-card.test.tsx:325-342`; `integration/training-adjustments.test.tsx:454` | ✅ |

#### Auditoria de segurança e privacidade (código do pacote + props)

| Item | Achado |
| ---- | ------ |
| O que o pacote recebe | Só `videoId` (`src/features/training/components/video-player.tsx:39`), vindo de `classifyVideoUrl` (`video.ts`, regex `^[A-Za-z0-9_-]{11}$`) via `video-links.tsx:69`. O pacote interpola o id cru no HTML (`videoId: '${videoId_s}'`, `PlayerScripts.js`); com o id validado não há injeção. ✅ |
| Domínios | `useLocalHTML` (`video-player.tsx:41`) faz o pacote usar `source: { html, baseUrl }` em vez de `uri: https://lonelycpp.github.io/.../iframe_v2.html` (`DEFAULT_BASE_URL`, `constants.js`). A página local só carrega `https://www.youtube.com/iframe_api`; o embed então busca recursos do YouTube/Google (`i.ytimg.com`, `*.googlevideo.com`, `www.google.com`, `googleads.g.doubleclick.net` etc.). `getYoutubeMeta` (oEmbed) não é importado. Nenhum domínio de terceiro fora do YouTube/Google. ✅ (P12 morto) |
| Props sobrescritas | `webViewProps` é espalhado depois dos padrões do pacote, então o `onShouldStartLoadWithRequest` do app substitui o do pacote (que no iOS abria links `https://www.youtube.com/` com `Linking.openURL`) e `originWhitelist` substitui `['*']`. `source`, `ref`, `onMessage` não são sobrescrevíveis. ✅ |
| `onShouldStartLoadWithRequest` iOS | `RNCWebViewImpl.m:1362` calcula `isTopFrame = URL == mainDocumentURL`; a carga inicial (`baseUrl` `https://www.youtube.com`, caminho `/`) passa, o iframe do embed passa como quadro interno. Quadros internos aninhados do embed (anúncios, consentimento `consent.youtube.com`) são bloqueados; pode afetar a reprodução: só o aparelho dirá. `target=_blank` sem `onOpenWindow` vira `loadRequest` no mesmo WebView (`RNCWebViewImpl.m:392`) e passa pelo filtro. |
| `onShouldStartLoadWithRequest` Android | `TopShouldStartLoadWithRequestEvent.kt` força `isTopFrame = true`; o Android não consulta navegações `http(s)` de quadros internos, então o iframe do embed carrega sem passar pelo filtro (filtro efetivo só no quadro principal). Quadros internos com esquema não-http (ex.: `intent://`) chegam como "quadro principal". |
| **S1 (Minor, VID-10)** `originWhitelist` desvia antes do filtro | Em `react-native-webview/src/WebViewShared.tsx:38-60` toda URL que não casa com `originWhitelist` vai para `Linking.canOpenURL`/`Linking.openURL` e nunca chega a `isAllowedPlayerRequest`. Com `['https://*', 'about:blank']` (`video-player.tsx:49`), uma navegação do conteúdo do player para `http://`, `intent://`, `vnd.youtube://`, `mailto:` abre o navegador ou outro app do sistema em vez de ser só bloqueada. Os testes de `video.test.ts:194-195` (`intent:`, `vnd.youtube`) testam a função, não o caminho real. Sem vazamento de dado do app (o conteúdo é do YouTube), mas contraria "qualquer outro destino é bloqueado". |
| **S2 (Minor, VID-10)** quadro principal aceita qualquer consulta | `video.ts:60` compara só `pathname === '/'`: `https://www.youtube.com/?qualquer` ou `/#x` como quadro principal é aceito e carregaria a página inicial do YouTube dentro do cartão. Baixa probabilidade (o embed linka para `/watch`), sem teste. |
| Arquivos, janelas, conteúdo misto | `allowFileAccess`, `allowFileAccessFromFileURLs`, `allowUniversalAccessFromFileURLs` `false`; `setSupportMultipleWindows` e `javaScriptCanOpenWindowsAutomatically` `false`; `mixedContentMode: 'never'`; `allowsLinkPreview: false` (`video-player.tsx:56-62`). ✅ |
| JS injetado | O pacote só injeta `loadVideoById`/`loadPlaylist`/getters com `JSON.stringify` e nenhum é chamado pelo app (sem `ref`; `videoId` fixo por `key`). A página escuta `message` de qualquer origem para comandos de player (play/pause/volume), sem acesso a dados do app. `domStorageEnabled: true` permite armazenamento do YouTube no WebView. ✅ |
| Cookies (modo sem cookies) | Perdido: o embed vem de `www.youtube.com`, que grava cookies de rastreio no armazenamento do WebView (compartilhado no Android com o resto do app, que não usa outro WebView). Registrado no spec (`spec.md:51`, "Confirmed? n") e no design, de forma correta e honesta, com a alternativa (patch para a opção `host`). **Pendente decisão do responsável** (P1). `CLAUDE.md` diz "cookie-less mode is not available" ✅ |
| Timeout e falhas | 20 s sem `onReady` -> `onFailure`; cancelado no `onReady` e ao desmontar (`video-player.tsx:30-34`); erro do player (`embed_not_allowed`, 150/101) cai em VID-07 com "Abrir vídeo" no navegador. ✅ |
| Dependências | `react-native-youtube-iframe@^2.4.1` (`package.json:42`, lock 2.4.1 com `integrity`), MIT, JS puro (compatível com Expo Go), dependência `events@^3.3.0`; peers `react-native-webview >=7` (14.0.1 instalado) e `react-native-web-webview` opcional. `npx expo-doctor` 20/20. `npm audit --omit=dev`: nenhuma vulnerabilidade no pacote novo nem em `events` (as 20 moderadas são de outros pacotes, preexistentes). `^` permite 2.x futuras; o lockfile fixa 2.4.1. |

#### Sensor (delta)

Testes: `tests/training`, `tests/routes/training-route.test.tsx`, `tests/integration/training-adjustments.test.tsx` (689 testes).

| # | Arquivo | Mutação | Resultado |
| - | ------- | ------- | --------- |
| P01 | `video-links.tsx:69` | passa a URL crua como `id` | ✅ Killed |
| P02 | `video.ts` (`classifyVideoUrl`) | qualquer host com caminho de YouTube vira player | ✅ Killed |
| P03 | `video.ts:57` | navegação irrestrita | ✅ Killed |
| P04 | `video.ts:60` | quadro principal com qualquer caminho | ✅ Killed |
| P05 | `video.ts:59` | qualquer host no player | ✅ Killed |
| P06 | `video-player.tsx:58` | `allowFileAccess: true` | ✅ Killed |
| P07 | `video-links.tsx:52` | remove `active &&` de `opened` | ➖ Sobrevivente equivalente: o ajuste durante o render (`video-links.tsx:37-44`) já zera `openIndex` quando `active` vira falso; P08 mata o comportamento |
| P08 | `video-links.tsx:40` | não zera o player quando o cartão sai | ✅ Killed |
| P09 | `video.ts` | aceita `http` | ✅ Killed |
| P10 | `video-links.tsx:57` | sem checagem de conexão | ✅ Killed |
| P11 | `video-player.tsx:31` | sem timeout de 20 s | ✅ Killed |
| P12 | `video-player.tsx:41` | sem `useLocalHTML` (página de terceiro) | ✅ Killed |
| P13 | `video-player.tsx:61` | `mixedContentMode: 'always'` | ✅ Killed |
| P14 | `video.ts:60` | embed de qualquer id | ✅ Killed |

**Result**: 13/13 não equivalentes mortos.

#### Gate

typecheck 0, lint 0, `npm test` 3 rodadas (109 suítes, 1764 passed, 0 avisos de worker), `npx expo-doctor` 20/20.

#### Lacunas e fix tasks propostas

1. **P1 (decisão, privacidade)**: confirmar a perda do modo sem cookies ou aplicar patch ao pacote para passar `host: 'https://www.youtube-nocookie.com'` ao `YT.Player` (e ajustar `isAllowedPlayerRequest` para o embed nesse host). Hoje "Confirmed? n".
2. **S1 (Minor, segurança)**: `originWhitelist: ['*']` em `video-player.tsx:49`, para que toda requisição passe por `isAllowedPlayerRequest` (que já recusa não-`https`); teste que afirme `originWhitelist` `['*']` ou, melhor, que nenhuma URL do conjunto adversarial de `video.test.ts:180-200` chegaria ao `Linking`. Done when: um mutante que volte a `['https://*', 'about:blank']` é morto.
3. **S2 (Minor)**: no quadro principal exigir `url.search === '' && url.hash === ''` além de `pathname === '/'` (`video.ts:60`); testes com `/?x` e `/#x`.
4. **Manual (obrigatório antes de dar VID-02 por entregue)**: no aparelho (Android e iOS, Expo Go) confirmar que o vídeo toca (sem erro 153/150), que o filtro do iOS não bloqueia quadros de que o embed precisa (consentimento, anúncios), que o áudio para ao trocar de exercício e ao sair, e que tocar no logo/"Assistir no YouTube" não abre nada inesperado.

**validate_state.py**: `training-adjustments` -> "0 error(s)", exit 0 (o veredito do topo continua o da verificação original; este delta é PASS-WITH-GAPS).

### Validation: delta do player, re-verificação (iteração 2) - PASS-WITH-GAPS (S1 e S2 fechados; 7/7 mutantes novos mortos; reprodução real ainda NÃO provada)

**Date**: 2026-12-06
**Diff range**: `4190b00` (T23), `dd97f72` (tipo do stub), `f40d3fe` (T24); `src`: `video-player.tsx:51`, `video.ts:53-62`.
**Verifier**: sub-agente independente; leitura de `node_modules/react-native-webview/lib/WebViewShared.js`, `apple/RNCWebViewImpl.m` e `react-native-youtube-iframe/src/YoutubeIframe.js`. Sensor em worktree descartável, removido; árvore real igual ao baseline.

| Item | Evidência | Resultado |
| ---- | --------- | --------- |
| **S1** o filtro decide antes do `Linking` | `WebViewShared.js` (`createOnShouldStartLoadWithRequest`): `compileWhitelist` = `['about:blank', ...lista]` vira `^<escape>` com `*` -> `.*`; com `['*']` a regex é `^.*`, que casa qualquer origem (inclusive vazia), então toda URL vai para `onShouldStartLoadWithRequest` e nada vai para `Linking`. O mesmo hook serve iOS e Android. `video-player.tsx:51`; teste com a função real do pacote `tests/training/video-player.test.tsx:82-117` - `loadRequest` recebe `false` e `canOpenURL`/`openURL` `not.toHaveBeenCalled()` para `http:`, `intent:`, `vnd.youtube:`, terceiro; `:62` `originWhitelist).toEqual(['*'])`; V15 e V21 (`about:*`) mortos | ✅ |
| **S2** quadro principal exato | `video.ts:61` `url.href === 'https://www.youtube.com/'`; `tests/training/video.test.ts:175-199` aceita a página com/sem barra e em maiúsculas, rejeita `/?x`, `/?`, `/#f`, `/#`, outros caminhos, `http`, `intent:`, `vnd.youtube:`, outro host; V16 (só caminho), V17 (origem+caminho), V18 (aceita `#`) mortos | ✅ |
| Página carregada pelo pacote | `YoutubeIframe.js:262-269`: com `useLocalHTML` e `baseUrlOverride` a fonte é `{ html, baseUrl: 'https://www.youtube.com' }` (sem barra). `new URL(...)` normaliza `https://www.youtube.com`, `https://www.youtube.com/`, `HTTPS://WWW.YOUTUBE.COM/`, `:443`, `/.` e `/%2e` para `https://www.youtube.com/` (conferido em Node); logo a barra final não importa. iOS: `loadHTMLString:baseURL:` (`RNCWebViewImpl.m:855-859`) passa pelo filtro com `isTopFrame` verdadeiro (`:1362`) e é aceito. Android: `loadDataWithBaseURL` não chama `shouldOverrideUrlLoading`, a carga inicial nem passa pelo filtro | ✅ |
| `about:blank` | aceito antes do parse (`video.ts:57`); V20 (aceitar `about:*`) morto | ✅ |
| `data:`, `blob:`, `javascript:` | `parse` funciona mas `protocol !== 'https:'` recusa (`video.ts:59`); com `['*']` chegam ao filtro e são só bloqueados, sem `Linking`. `blob:` de mídia (MSE) não é navegação, não passa pelo filtro; um `about:srcdoc` em quadro interno era e continua bloqueado | ✅ |
| `http` | V19 (aceitar `http:`) morto | ✅ |
| Regressão funcional de T23/T24 | T23 só tira o efeito colateral (`Linking`): o conjunto bloqueado é o mesmo de antes, porque o que a lista antiga deixava passar já ia ao filtro e o resto era bloqueado. T24 só recusa consulta ou fragmento no quadro principal; a página do pacote não usa `location`/`hash` (`PlayerScripts.js`). Não há nova causa de falha de carga visível no código | ✅ (risco de aparelho inalterado) |

**Sensor (iteração 2)**: V15 lista antiga, V16 comparação só por caminho, V17 origem+caminho (aceita `?x`), V18 aceita fragmento, V19 aceita `http`, V20 aceita `about:*`, V21 lista `['https://*','about:*']`: 7/7 mortos. **Result**: sem sobreviventes no player.

**Gate**: typecheck 0, lint 0, `npm test` 3x 109 suítes/1798 passed, `npx expo-doctor` 20/20.

**Lacunas remanescentes (ranqueadas)**:

1. **Manual, obrigatório (VID-02, VID-04, VID-10)**: no aparelho, Expo Go, Android e iOS: (a) "Ver vídeo" toca sem erro 153/150; (b) no iOS, o filtro não bloqueia quadros de que o embed precisa (consentimento `consent.youtube.com`, anúncios `googleads`/`doubleclick`): se o player ficar preto ou cair no timeout de 20 s, é isso; (c) tocar no logo/"Assistir no YouTube" e no título não abre nada nem navega o cartão; (d) o áudio para ao trocar de exercício e ao sair; (e) offline mostra "Vídeo precisa de internet.".
2. **P1 (decisão, privacidade)**: modo sem cookies ainda pendente ("Confirmed? n").
3. Nota: `mediaPlaybackRequiresUserAction: true` sobrescreve o `false` do pacote; com `play={false}` é coerente, mas o aparelho deve confirmar que o toque no player inicia a reprodução.

## Delta: player react-native-youtube-bridge

### Validation: delta da troca de player (T29-T32; commits 8567790, 3d54d05, 188e015, 90293c9) - PASS-WITH-GAPS (VID-01..11 com teste que fixa o valor do spec; 47/51 mutantes mortos; reprodução real NÃO provada)

**Date**: 2026-12-06
**Spec**: `spec.md` (VID-02, VID-07 e VID-10 "Changed after verification (T31)"; sem IDs novos).
**Verifier**: sub-agentes independentes (autor != verificador) em 4 lentes: segurança, spec, ciclo de vida e mutação. `failedLenses` vazio: nenhuma lente deixou de ser executada. A lente de segurança foi só leitura de código e das fontes do pacote (não executou testes); a de ciclo de vida rodou `expo-doctor` (20/20) e leu código. O sensor de mutação rodou em worktree descartável (árvore real sem alterações, `git status` limpo salvo `.claude/` não rastreado).
**Redator**: reconferiu por amostragem `video.ts:59-67` (filtro), `video-player.tsx:15,47,51,55,70,71,77` (timeout 20 s, `failure.current`, `originWhitelist ['*']`, `mixedContentMode 'never'`), `video-links.tsx:36-53` (reset ao desativar, `active &&`) e `PLAYER_BASE_URL` em `video.ts:15`: todas as evidências do dossiê conferem. `validation.md` não tinha nenhuma menção ao bridge antes deste delta.

**Gate**: `npm run typecheck` 0; `npm run lint` 0; testes de vídeo isolados (`video-player`, `video-links`, `video.test.ts`) 3 suítes, 228 testes verdes; suíte completa rodada pelo orquestrador: 109 suítes, 1841 testes verdes; `npx expo-doctor` 20/20.

**Limite do jest (explícito)**: a reprodução real do vídeo, o comportamento do filtro no WebView nativo (Android e iOS, incluindo quadros internos), o Hermes e a parada do áudio NÃO são prováveis em jest. `tests/setup-youtube.js` mocka o pacote (o `YoutubeView` vira um `View` que espalha as props), então `onMessage`, o evento `ready`, o parse de erros (1000), o `onError` da WebView (1001) e a ordem de espalhamento de `webViewProps` do pacote real nunca são exercitados. Só a função de filtro e o `createOnShouldStartLoadWithRequest` real do `react-native-webview` rodam de verdade.

#### Evidência por requisito

| VID | Evidência (teste) | Fixa o valor do spec | Resultado |
| --- | ----------------- | -------------------- | --------- |
| VID-01 | `tests/training/video-links.test.tsx:85-111`; `video.test.ts:7-37` | sim | OK |
| VID-02 | `video-player.test.tsx:18-26` (videoId, `useInlineHtml`, sem `webViewUrl`, config `{autoplay:false,controls:true,playsinline:false,rel:false,muted:false}`); `video-links.test.tsx:121-131`; `exercise-card.test.tsx:305-323` | sim (o HTML real do pacote depende do mock) | OK, reprodução pendente em aparelho |
| VID-03 | `video-links.test.tsx:133-152` | sim | OK |
| VID-04 | `video-links.test.tsx:262-291`; `exercise-card.test.tsx:343-358`; `tests/routes/training-route.test.tsx:316-376`; `video-player.test.tsx:60-66` (destroy no unmount) | sim (parada real do áudio não é verificável) | OK, áudio pendente em aparelho |
| VID-05 | `video-links.test.tsx:154-166` (depende de `key`; mutante M24 morto) | sim | OK |
| VID-06 | `video-links.test.tsx:168-200`; integração `training-adjustments.test.tsx` | sim | OK |
| VID-07 | `video-player.test.tsx:96-186` (100, 101, 150, 152, 153, 1001, -2; código inválido; log `[video] erro N\|timeout`; nada fora de `__DEV__`; timeout); `video-links.test.tsx:202-260`; `video.test.ts:270-291` | sim | PARCIAL (ver G2, G3, G4) |
| VID-08 | `video-links.test.tsx:22-46`; `video.test.ts:40-67` | sim | OK |
| VID-09 | `video-links.test.tsx:48-69,106-110`; `video.test.ts:69-95` | sim | OK |
| VID-10 | `video-player.test.tsx:68-153` (flags do WebView, `originWhitelist ['*']`, passagem pelo `createOnShouldStartLoadWithRequest` real, sem `Linking`); `video.test.ts:168-267` | sim (teste mais forte; filtro padrão do pacote é descartado pelo mock) | OK, filtro em aparelho pendente |
| VID-11 | `exercise-card.test.tsx:325-341`; integração `training-adjustments.test.tsx` | sim | OK |

`classifyVideoUrl` (allow-list de entrada) está intacta: o diff `188e015^..188e015` em `video.ts` só mexe em `PLAYER_BASE_URL` (`https://localhost/`), nos tipos de falha e na comparação do `href`.

#### Auditoria de segurança e privacidade

- **Rede**: com `useInlineHtml` o pacote só contata `www.youtube.com` (`iframe_api` e o embed). `webViewUrl` (`react-native-youtube-bridge.pages.dev`) e `useYoutubeOEmbed` não são usados; `video-player.tsx` não passa `webViewUrl` nem `origin`. Resíduo aceito: o JS do `iframe_api` roda no quadro principal com a ponte `ReactNativeWebView` (confiança no Google).
- **Filtro de navegação** (`video.ts:59-67`): só `about:blank`, `about:srcdoc`, `https://localhost/` exato e `https://www.youtube.com/embed/<id-do-vídeo>` (sem userinfo nem porta). Sem brecha na análise estática (esquemas `http`, `intent`, `vnd.youtube`, `data`, `javascript`, `blob`, `file`, hosts parecidos, outro id, `%2f`, `..`). O jest usa o `URL` do Node; no app o `URL` vem do whatwg-url do Expo e pode divergir em casos de borda (item de aparelho).
- **Props do WebView**: `originWhitelist ['*']`, `mixedContentMode 'never'`, acesso a arquivos e universal desligados, janelas múltiplas e `javaScriptCanOpenWindowsAutomatically` desligados. `mediaPlaybackRequiresUserAction=false` vem do pacote, com `autoplay:false` no `playerVars`.
- **Mensagens do WebView** (Minor): o pacote não valida forma nem origem do quadro; um quadro hostil poderia enviar `ready` ou `error` e causar só negação do player ou fallback indevido. O app reduz o código a inteiro (`playerErrorFailure`) e nunca interpola texto do WebView. Sem gravação de estado, chamada de API ou segredo no WebView.
- **Privacidade** (Minor): o embed vem de `www.youtube.com`, sem modo sem cookies; o YouTube recebe IP, agente, id do vídeo, origem `https://localhost` e pode gravar cookies (o `CookieManager` do Android é compartilhado). Registrado em `spec.md:55` e `design.md:222,252`. Documentação desatualizada: o `CLAUDE.md` ainda diz que o embed passa "sempre" por `youtube-nocookie.com` e cita `tests/setup-webview.js` (não existe mais).
- **Logs**: só `if (__DEV__) console.warn('[video] erro N|timeout')`, sem URL, id ou carga. O pacote ainda loga erros em `__DEV__` por conta própria.
- **Cadeia de suprimentos**: `react-native-youtube-bridge` 2.2.4 + `@react-native-youtube-bridge/react` 2.1.8 + `core` 2.2.3 (MIT, sem código nativo, sem hooks de instalação); `react-native-webview` 14.0.1 deduplicado. `package.json` usa `^2.2.4` (aceita 2.x novo sem revisão).

#### Sensor de discriminação (51 mutantes, só nos testes de vídeo; baseline 228 verdes)

**Mortos (47)**: M01 (URL crua ao player), M02 (filtro aceita tudo), M03 (`http:`), M04 (`intent:`, `vnd.youtube:`, `data:`, `javascript:`), M05 (embed de outro id), M06/M06b/M06c (`allowFileAccess`, `...FromFileURLs`, `...UniversalAccess`), M07 (`mixedContentMode 'always'`), M08 (não zera `openIndex`), M09 (offline não bloqueia), M10/M10b/M10d/M10e (timeout removido, 0, não pulado em `ready`, não limpo no unmount), M11/M11b (erro sem falha; 101/150 sem fallback imediato), M12/M12b/M12c (mensagem sem código, texto vazio, código não inteiro), M13 (`http:` no classify), M14/M14b (id de 10 a 12 caracteres), M15/M15b/M15c (sufixo, contém `youtube.com`, userinfo e porta), M16/M16b/M16c/M16d (autoplay, muted, controls, rel), M17/M17b/M17c (log fora de `__DEV__`, sem guarda, com código), M18 (`useInlineHtml` falso), M19 (fallback abre URL diferente), M20 (`originWhitelist ['https://*']`), M21 e M32 (caminho/consulta/fragmento na página própria), M22 (host por sufixo), M23 (falha não limpa ao reabrir), M24 (player sem `key`), M26/M26b (`about:blank`, `about:srcdoc`), M27 (`playsinline`), M28 (múltiplas janelas), M29 (abrir janelas automaticamente), M31 (id inválido ignorado), M33 (honrar `isTopFrame`), M34 (toggle não fecha), M35 (`webViewUrl` de terceiro).

**Sobreviventes (4)**:

| Mutante | Descrição | Classificação |
| ------- | --------- | ------------- |
| M10c | `PLAYER_READY_TIMEOUT_MS` 20 s virado 60 s | não fixa o valor do spec (testes avançam o relógio com a constante importada) |
| M19b | botão externo abre a URL crua em vez do `href` normalizado | sem teste com espaços/maiúsculas |
| M30 | `failure.current = onFailure` removido | sem teste de troca de callback entre renders (pai real passa `setFailure` estável) |
| M08b | remover `active &&` em `opened` | quase equivalente (o reset em render já zera `openIndex`) |

#### Lacunas ranqueadas e fix tasks propostas (nenhuma bloqueia; nenhuma foi corrigida aqui)

1. **G1 (Major, verificação, pendente do usuário)**: o filtro em aparelho. Android reporta `isTopFrame` sempre true; iOS roda o filtro também para sub-quadros (`RNCWebViewImpl.m:1362`). Qualquer redirect de quadro para outro host (consentimento, anúncios, `blob:`) vira bloqueio e o player pode ficar em branco até o timeout de 20 s. Fix: executar os itens de aparelho abaixo; se quebrar, logar só o host (sem caminho) em `__DEV__` e ampliar a lista de forma mínima, sem afrouxar o esquema. Done when: o vídeo toca no Android e no iOS.
2. **G2 (Major, documentação)**: este delta fecha a ausência de registro da troca (T29-T32 sem verificação independente). Fix task: após os itens de aparelho, atualizar o status dos VID-02, VID-07 e VID-10 no `spec.md` (hoje "Changed after verification"). As linhas do delta "player iframe" acima são históricas; vale o delta atual.
3. **G3 (Minor, teste, mock)**: teste de contrato leve com o pacote real (`jest.requireActual` com `react-native-webview` mockado): disparar `onMessage` com `{type:'ready'}` e `{type:'error',error:{code:101}}`, conferir `player.emit` e que o `onShouldStartLoadWithRequest` do app prevalece. Fixar `react-native-youtube-bridge` em `2.2.4` exato.
4. **G4 (Minor, teste VID-07)**: no `VideoLinks`, com fake timers, avançar 20 s sem `ready` e afirmar "Não foi possível carregar o vídeo (sem código).", o botão "Abrir vídeo" e o rótulo "Ver vídeo". Também fixar o literal: `expect(PLAYER_READY_TIMEOUT_MS).toBe(20_000)`, com `19_999` sem falha e `+1` com falha (mata M10c).
5. **G5 (Minor, testes)**: M19b (endereço externo `'  HTTPS://Example.com/a b  '` abre `https://example.com/a%20b`) e M30 (rerender com `onFailure` novo, o novo é chamado no erro e no timeout).
6. **G6 (Minor, ciclo de vida)**: o player não fecha ao perder foco sem desmontar a tela (rota empilhada ou app em segundo plano; o áudio pode continuar). Fix: `active={position === current && focused}` com `useIsFocused()` em `src/app/training/[date].tsx:135`; opcionalmente fechar em `AppState` diferente de `active`.
7. **G7 (Minor, privacidade e docs)**: atualizar o parágrafo "Exercise video" do `CLAUDE.md` (bridge, `isAllowedPlayerRequest`, `tests/setup-youtube.js`, sem modo sem cookies, YouTube pode gravar cookies). Avaliar `incognito` e `thirdPartyCookiesEnabled:false` e registrar a decisão como AD em `STATE.md`.
8. **G8 (Info)**: queda de rede com o player aberto não é tratada (aceitável pelo spec); contraste de `colors.warning` e `colors.danger` nos dois temas não medido; `playsinline:false` pode abrir tela cheia nativa no iOS (ajustar `PLAYER_VARS` se incomodar); aceitar o risco das mensagens do WebView sem validação.

#### Itens de aparelho pendentes do usuário (Expo Go; Android e iOS; reprodução NÃO provada)

- [ ] "Ver vídeo" toca sem erro 150/153 e o toque no player inicia a reprodução (`autoplay:false`).
- [ ] iOS e Android: o filtro não bloqueia quadros de que o embed precisa (consentimento, anúncios); se ficar preto ou cair no timeout de 20 s, é isto (G1).
- [ ] Tocar no logo, no título ou em "Assistir no YouTube" não abre nada inesperado nem navega o cartão.
- [ ] O áudio para ao trocar de exercício, fechar o vídeo, sair da tela e ao ir para segundo plano (G6).
- [ ] Offline mostra "Vídeo precisa de internet."; falha mostra a mensagem com código e "Abrir vídeo" abre o navegador.
- [ ] Comportamento de `URL` no Hermes para casos de borda (`localhost.`, IPv6, `..%2f`).
- [ ] iOS: `playsinline:false` abre tela cheia nativa? Voltar do modo tela cheia mantém o cartão utilizável?

**Veredito do delta**: PASS-WITH-GAPS. Código e testes fixam os valores do spec e a fronteira de segurança está discriminada (47/51 mutantes mortos, sobreviventes sem impacto de segurança direto); a reprodução e o filtro reais seguem sem prova até os itens de aparelho.

---

## Re-verificação independente (2026-12-07)

**Verifier**: sub-agente independente (autor != verificador), re-verificação restrita às lacunas abertas. HEAD `be1395b`. Gate na árvore real: typecheck 0, lint 0, 149 suítes e 2545 testes passaram, nenhum pulado. Mutantes em `git worktree` descartável, removido no fim. Nenhum código ou teste alterado.

| Lacuna aberta | Evidência agora | Mutante | Situação |
| ------------- | --------------- | ------- | -------- |
| G1 original (UNSCH-12, data mantida na lista) | `tests/routes/treinos-detail.test.tsx:251` | linha escondida após a falha: morto, inclusive rodando só o caso UNSCH-12 | Fechada |
| G2 a G5 originais (spec e design) | `spec.md` (UNSCH-01, 06, 09, VID-07, VID-10), `design.md:263` | - | Fechadas |
| Bridge G1 (filtro e reprodução em aparelho) | Relato do responsável em 2026-12-07: "Toca dentro do cartao sem erro (android e ios)" | - | Fechada pelo teste do responsável (não conduzido por esta verificação) |
| Bridge G2 (status de VID-02, 07, 10) | Tabela de `spec.md` atualizada nesta verificação | VID-02 `playsinline: false`, VID-07 erro ignorado, VID-10 filtro aberto: mortos | Fechada |
| Bridge G3 (contrato com o pacote real, versão exata) | `tests/training/youtube-bridge-contract.test.tsx`, `package.json` em `2.2.4` | `^2.2.4`: morto | Fechada |
| Bridge G4 e M10c (20 s) | `tests/training/video-links.test.tsx:257-262` | 60 s: morto | Fechada |
| Bridge G5, M19b e M30 | `video-links.test.tsx:39-45`, `video-player.test.tsx` (callback mais recente) | M19b e M30: mortos | Fechada |
| Bridge G6 (perda de foco) | `src/app/training/[date].tsx:127` `position === current && focused`, `training-route.test.tsx:381` | sem `focused`: morto | Fechada no código |
| Bridge G7 (documentação e cookies) | `CLAUDE.md` (Exercise video), `design.md:229` | - | Documentação fechada. Privacidade: ver abaixo |
| M08b (`active &&`) | o ajuste no render já zera `openIndex` | sobrevive | Equivalente nos fluxos alcançáveis (um cartão fora de vista não recebe toque) |

**Aberto, só em aparelho (não relatado)**: o áudio parar ao trocar de exercício, fechar o vídeo, sair da tela e ir para segundo plano (VID-04, o app não trata `AppState`), a mensagem "Vídeo precisa de internet." offline, o toque no logo ou no título não abrir nada, a tela cheia no iOS, os casos de borda de `URL` no Hermes, e a remoção de agendamento contra o backend publicado (409, 404, concluído só no aparelho).

**Aberto, decisão do responsável**: o modo sem cookies (`spec.md`, "Confirmed? n") e o teste de `incognito` e `thirdPartyCookiesEnabled: false` recomendado em `design.md:229`.

**Defeito encontrado (Minor, acessibilidade)**: o token claro `warning` `#D97706` como texto dá 3,19:1 sobre `surface` e 3,04:1 sobre `background`, abaixo de 4,5:1 (WCAG 1.4.3). Atinge "Vídeo precisa de internet." (`video-links.tsx:81`) e "Alterado: toque em Concluir" (`exercise-card.tsx:69`). `danger` passa nos dois temas e `warning` passa no escuro. Tarefa: escurecer o token claro e fixar o contraste em `tests/ui/theme.test.ts`.

**Sensor desta rodada**: 10 mutantes, 9 mortos, 1 equivalente.

---

## Rodada final (2026-12-07)

**Verifier**: o mesmo sub-agente independente (autor != verificador), só sobre o que restava. HEAD `09357c0`. Gate na árvore real: typecheck 0, lint 0, 149 suítes e 2557 testes passaram. Mutantes em `git worktree` descartável, removido no fim.

| Item | Evidência | Situação |
| ---- | --------- | -------- |
| Contraste do `warning` claro | `181f3ff`: `#B45309`, `tests/ui/theme.test.ts` "WCAG 1.4.3: the warning text" exige 4,5:1 em `background`, `surface` e `surfaceMuted` nos dois temas. Voltar a `#D97706` é morto | Fechado |

**Restam, todos com o responsável**:

- aparelho: o áudio parar ao trocar de exercício, fechar, sair da tela e ir para segundo plano, a mensagem offline do vídeo, o toque no logo ou no título, a tela cheia no iOS, os casos de borda de `URL` no Hermes e a remoção de agendamento contra o backend publicado;
- decisão: o modo sem cookies e o teste de `incognito` e `thirdPartyCookiesEnabled: false`.

---

## VID-12 e testes do responsável (2026-12-07)

**Verifier**: o mesmo sub-agente independente (autor != verificador). HEAD `9002b17`. Gate na árvore real: typecheck 0, lint 0, 149 suítes e 2558 testes passaram, `expo-doctor` 20/20. Mutantes em `git worktree` descartável, removido no fim. Nenhum código ou teste alterado.

### Testes do responsável em aparelho

Palavras dele: "Butao do android Funciona. Testes OK. Nao aceitamos cookies." As perguntas sobre o vídeo cobriam o áudio parar ao trocar, fechar, sair e ir para segundo plano, a mensagem offline, o toque no logo ou no título não abrir nada inesperado, a tela cheia no iOS manter o cartão utilizável e a remoção de agendamento com o backend publicado. Ficam registrados como aprovados pelo responsável (não conduzidos por esta verificação), junto com a reprodução dentro do cartão em Android e iOS já relatada.

**Esses testes foram feitos antes de `9002b17`.** A reprodução com os cookies recusados não foi testada em aparelho. Os casos de borda de `URL` no Hermes não foram relatados.

### Os três props chegam ao WebView nativo

`react-native-youtube-bridge/lib/module/YoutubeView.js:187` espalha `webViewProps` depois dos padrões do pacote, e `react-native-webview` 14.0.1 repassa `incognito`, `thirdPartyCookiesEnabled` e `sharedCookiesEnabled` (`WebView.android.tsx:260,283`, `WebView.ios.tsx:201,236`). Teste: `tests/training/youtube-bridge-contract.test.tsx` "VID-12: the WebView accepts and keeps no cookies", que roda com o pacote real e o WebView simulado. Mutantes: cada prop invertido e removido, 6 de 6 mortos. O teste prova o repasse dos props, não o comportamento nativo.

### O que a biblioteca instalada faz com eles

| Prop | Android | iOS |
| ---- | ------- | --- |
| `thirdPartyCookiesEnabled: false` | recusa cookies de terceiros (`RNCWebViewManagerImpl.kt:709-711`). O embed é terceiro para `https://localhost/` | não existe implementação |
| `incognito: true` | apaga uma vez os cookies existentes do app todo, pede para não usar cache, limpa histórico e dados de formulário (`RNCWebViewManagerImpl.kt:469-488`). Não desliga nem limpa o armazenamento DOM | armazenamento não persistente (`RNCWebViewImpl.m:462-463`): cookies, armazenamento e cache só em memória |
| `sharedCookiesEnabled: false` | sem efeito (setter vazio) | não troca cookies com o armazenamento do app (já é o padrão) |

| Cláusula do VID-12 | Resultado |
| ------------------ | --------- |
| recusa cookies de terceiros | Android: atendida no código. iOS: nenhum prop faz isso |
| recusa cookies compartilhados | atendida (iOS pelo prop, Android não tem o recurso) |
| "não persiste dados" | iOS: atendida. **Android: não garantida**: o pacote liga `domStorageEnabled` (`YoutubeView.js:174`), o app não o desliga, e `incognito` não toca nele, então o que a página gravar em `localStorage` fica no aparelho (não foi verificado se o WebView restringe isso para o quadro do YouTube ao recusar cookies de terceiros) |
| "não aceitar cookies" | **iOS: não garantida**: o armazenamento em memória aceita cookies enquanto o player existe. Se o WebKit bloqueia os de terceiros por conta própria, não foi verificado |

Também não garantido no Android: o "sem cache". `cacheEnabled` fica no padrão `true`, e o seu setter grava o mesmo `cacheMode` que o `incognito` (`RNCWebViewManagerImpl.kt:466`), então a ordem de aplicação decide. O comentário em `video-player.tsx` ("nothing is kept on the device", "no cache"), a AD-008 e o `CLAUDE.md` afirmam mais do que o código entrega no Android. Se o YouTube de fato grava algo no armazenamento DOM não foi observado em aparelho.

### Para fechar (uma das duas)

1. Código: acrescentar `domStorageEnabled: false` e `cacheEnabled: false` aos `webViewProps`, com asserção no teste de contrato, e testar no aparelho que o vídeo ainda toca (o player pode depender do armazenamento DOM). No iOS resta decidir se cookie só em memória é aceitável.
2. Texto (decisão do responsável): reescrever VID-12, AD-008, `CLAUDE.md` e o comentário para o que é entregue: sem cookies de terceiros no Android, nada gravado no iOS, armazenamento DOM mantido no Android.

Em qualquer das duas, falta o teste de reprodução em Android e iOS depois de `9002b17`.

---

## VID-12 reverificado (2026-12-07, `f3da053`)

Substitui o veredito e o "Para fechar" da seção anterior. Gate na árvore real: typecheck 0, lint 0, 149 suítes e 2558 testes passaram, `expo-doctor` 20/20.

- `domStorageEnabled: false` e `cacheEnabled: false` em `video-player.tsx`, com asserção em `tests/training/youtube-bridge-contract.test.tsx` "VID-12". Mutantes (cada um invertido e removido): 4 de 4 mortos, em `git worktree` descartável já removido.
- No Android o prop sobrepõe o `domStorageEnabled = true` da criação do WebView (`RNCWebViewManagerImpl.kt:78` e `:587-589`), e `cacheEnabled` e `incognito` passam a pedir o mesmo `cacheMode`, então a ordem não importa mais.
- VID-12, a linha "Cookies" do spec, a AD-008, o `CLAUDE.md`, o comentário e o design (G7) agora separam o que cada sistema entrega, inclusive que o iOS não tem prop para recusar cookies em memória. As frases de abertura ("não aceita cookies", "No cookies") são mais largas, mas vêm qualificadas no mesmo parágrafo.

### O que resta

1. **Aparelho (responsável)**: reproduzir um vídeo em Android e iOS depois de `9002b17` e `f3da053`. Os testes dele são anteriores. Sem armazenamento local há risco de tela preta ou erro 150/152/153, o que afetaria também VID-04.
2. **Resíduo no Android, não observado**: só cookies de terceiros são recusados. Um cookie da própria página `https://localhost/` (um script do documento principal poderia gravá-lo) não tem prop que o recuse e só seria apagado na próxima criação do player. Também não foi verificado se o `cacheMode` sem cache impede a escrita em disco ou só a leitura. Nesses dois pontos o "SHALL NOT guardar" do VID-12 é mais amplo que o que o código prova.
3. **Aparelho**: casos de borda de `URL` no Hermes, não relatados.

---

## Aprovação no aparelho e `URL` do aparelho (2026-12-07)

Código igual ao de `f3da053` (depois dele só documentação mudou: `.specs/` e `CLAUDE.md`). Gate: typecheck 0, lint 0, 149 suítes e 2558 testes passaram.

### Reprodução com cookies recusados: aprovada

Pedido ao responsável: tocar dois ou três vídeos de exercício em Android e iPhone com os cookies recusados (`9002b17` e `f3da053`). Resposta: "Testei. Aprovado". Teste em aparelho dele, não conduzido por esta verificação. Fecha o item 1 da seção anterior e o risco para o VID-04.

### Casos de borda de `URL`: fechado por evidência, sem aparelho

- No aparelho o `URL` global é o `whatwg-url-minimum` 0.2.0, em JavaScript, instalado por `expo/src/winter/runtime.native.ts:16` (`expo/src/winter/url.ts` o reexporta).
- O jest instala essa mesma implementação como `global.URL` (conferido). A afirmação anterior deste relatório, de que o jest usa o `URL` do Node, estava errada: os 158 testes de `tests/training/video.test.ts` já rodam no parser do aparelho.
- Sonda em `git worktree` descartável (já removido), com `classifyVideoUrl` e `isAllowedPlayerRequest` reais: `localhost.`, `localhost..`, IPv6 (`[::1]`, `[::ffff:127.0.0.1]`, forma longa, colchete aberto), `www.youtube.com.` e variações com `..%2f` são todos recusados pelo filtro e nenhum vira id do YouTube.
- Diferencial contra o `URL` do Node em 1.064.448 endereços gerados (esquema, usuário, host, porta, caminho e sufixo): o parser do aparelho não permitiu nada que o do Node recuse, não recusou nada a mais e não reconheceu id diferente.
- Resta só a diferença de motor (V8 aqui, Hermes no aparelho) para o mesmo código. Ela poderia pesar no tratamento de hosts não ASCII (`normalize`, `\p{}`), fora dos três casos. Tratado como risco aceito pela verificação, não como lacuna.
- Melhoria opcional: fixar os três casos em `tests/training/video.test.ts`, que hoje não os cita.

### Única lacuna

O resíduo no Android descrito na seção anterior (cookie gravado pela própria página `https://localhost/` e escrita em disco do cache). A aprovação cobre a reprodução, não o que fica gravado. Para fechar, uma das duas: inspecionar o WebView do player em desenvolvimento no Android (`chrome://inspect`, conferir cookies de `localhost`), ou o responsável aceitar o resíduo (ou restringir o texto do VID-12 a cookies de terceiros e armazenamento local).

---

## Resíduo aceito e texto do VID-12 (2026-12-07)

O responsável escolheu aceitar o resíduo e restringir o requisito (resposta "aceito", repassada pelo coordenador). Fica **aceito, fora das lacunas**: no Android, um cookie criado pela própria página local do player (`https://localhost/`) não é recusado, e não foi provado que desligar o cache impede escrita em disco. Registrado também na linha "Cookies" das suposições do `spec.md`. Código, testes e dependências iguais aos de `f3da053`, então o gate anterior vale (149 suítes, 2558 testes).

Conferência da nova redação contra o código:

| Trecho do VID-12 | Evidência | Resultado |
| ---------------- | --------- | --------- |
| recusar cookies compartilhados | `sharedCookiesEnabled: false` (no Android o recurso não existe) | confere |
| no Android, cookies de terceiros (os do YouTube) | `thirdPartyCookiesEnabled: false`, `RNCWebViewManagerImpl.kt:709-711` | confere |
| sem cache | `cacheEnabled: false` e `incognito: true` como opções de abertura, escrita em disco coberta pelo resíduo aceito | confere |
| no Android, sem armazenamento local | `domStorageEnabled: false`, `RNCWebViewManagerImpl.kt:587-589` | confere |
| armazenamento não persistente (sem dizer o sistema) | só o iOS recebe um armazenamento não persistente (`RNCWebViewImpl.m:462-463`). No Android o `incognito` apaga cookies antigos e pede para não usar cache (`RNCWebViewManagerImpl.kt:469-488`), o armazenamento continua persistente | **vale só para o iOS** |

**Para fechar** (texto, sem código): o final do VID-12 passar a "e SHALL abrir o WebView em `incognito` e sem cache, com armazenamento não persistente no iOS e sem armazenamento local no Android". Essa redação já está conferida, então o veredito passa a PASS quando for aplicada.

Texto fora do requisito que ainda afirma mais que o resíduo aceito: a AD-008 ("Todo WebView não persiste dados") e o comentário de `video-player.tsx` ("nothing kept on the device").

---

## Fechamento (2026-12-07)

O VID-12 traz a redação conferida na seção anterior, sem alteração. A AD-008 e o comentário de `video-player.tsx` agora citam o resíduo aceito e o limite do iOS. No código só mudou comentário. Gate: typecheck 0, lint 0, 149 suítes e 2558 testes passaram. Nenhuma lacuna aberta.
