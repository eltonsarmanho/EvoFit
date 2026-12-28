# LESSONS - auto-maintained by scripts/lessons.py

> Machine-owned. Do NOT hand-edit. Changes are overwritten on the next `lessons.py` write.
> Canonical state lives in `.specs/lessons.json`. Edit lessons only via the script.
> promote_threshold=2 distinct features · window_days=45 · quarantine_threshold=2

## Confirmed (load these at Specify/Design)

Corroborated across multiple features. Safe to apply as guidance.

### L-049 - A testID computed from the same condition as an element does not prove which element renders: assert the rendered component.
- signal: `surviving_mutant` · recurrence: 3 feature(s) · scope: `ui` · harmful: 0
- features: navigation-ux, evolution-clarity, load-overview
- evidence: NAV-G3a stack-header.tsx (ui) (+2 more)
- last seen: 2026-12-27T21:24:26Z

## Candidates (under observation - do NOT load as guidance yet)

Seen once or not yet corroborated. Tracked, not trusted.

### L-001 - Wire every retention or cleanup repository function to a production trigger and test the trigger, not only the repository function.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `local-store` · harmful: 0
- features: training-execution
- evidence: TRAIN-23 drafts-repo.ts:82 (local-store)
- last seen: 2026-12-05T02:22:42Z

### L-002 - Pair every fallback-on-error rule with a negative test that an error outside the rule never serves the stored copy.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `offline-cache` · harmful: 0
- features: training-execution
- evidence: M13 queries.ts:56 (offline-cache)
- last seen: 2026-12-05T02:22:42Z

### L-003 - After a user action assert the value persisted in SQLite, not only the in-memory mirror.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `local-store` · harmful: 0
- features: training-execution
- evidence: M37 draft-store.ts:260 (local-store)
- last seen: 2026-12-05T02:22:42Z

### L-004 - Assert that a screen calls no other endpoint with not.toHaveBeenCalled on the endpoint mock, not only by mocking it.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `routes` · harmful: 0
- features: training-execution
- evidence: M41 treinos/[cycleId]/[templateId].tsx:23 (routes)
- last seen: 2026-12-05T02:22:42Z

### L-005 - Test the state where memory and storage differ, such as a failed write, when asserting that memory wins on reopen.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `draft-store` · harmful: 0
- features: training-execution
- evidence: M57 draft-store.ts:126 (draft-store)
- last seen: 2026-12-05T02:22:42Z

### L-006 - Define the payload for partially filled composite inputs in the spec before implementing the encoder.
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `spec` · harmful: 0
- features: training-execution
- evidence: TRAIN-13 payload.ts:20 (spec)
- last seen: 2026-12-05T02:22:42Z

### L-007 - State in the spec what restart a wait means, the singular wording of counted texts, and any time tolerance.
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `spec` · harmful: 0
- features: training-execution
- evidence: TRAIN-28/41/50 (spec)
- last seen: 2026-12-05T02:22:42Z

### L-008 - After a spec amendment settles an unspecified case, add a test asserting each literal example and boundary value the amendment states.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `spec` · harmful: 0
- features: training-execution
- evidence: Md2 payload.ts:20, Mg use-rest-timer.ts:33 (TRAIN-13, TRAIN-50) (spec)
- last seen: 2026-12-05T13:16:21Z

### L-009 - When a criterion says state is kept after a failure, assert the rendered state after the failure, not only that storage was untouched.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `routes` · harmful: 0
- features: training-adjustments
- evidence: UNSCH-12 use-unschedule.test.tsx:163 (routes)
- last seen: 2026-12-05T16:21:11Z

### L-010 - State the exact accepted forms of an allow-list in the spec, including neutral addresses and query parameters.
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `spec` · harmful: 0
- features: training-adjustments
- evidence: VID-10 domain/video.ts:49 (spec)
- last seen: 2026-12-05T16:21:11Z

### L-011 - Use fractional fixtures for any value the screen rounds, so the rounding itself is asserted.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `components` · harmful: 0
- features: diary-history
- evidence: M16 heart-rate-block.tsx:23 (components)
- last seen: 2026-12-06T02:33:27Z

### L-012 - Test parsers of free-text server values with unknown formats that contain digits, not only with digit-free text.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `domain` · harmful: 0
- features: diary-history
- evidence: DIARY-32 edge case loads.ts:6 (domain)
- last seen: 2026-12-06T02:33:27Z

### L-013 - Define in the spec which fields make a state true and whether a quoted phrase must appear as text or label.
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `spec` · harmful: 0
- features: diary-history
- evidence: DIARY-05 DIARY-22 validation.md (spec)
- last seen: 2026-12-06T02:33:27Z

### L-014 - When an AC names several data sources (e.g. day and executions read from the stored copy), trace each one to the call site and add a route test per source; a domain test with an abstract flag does not prove the wiring.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `src/features/*/use-*.ts` · harmful: 0
- features: diary-unschedule
- evidence: DUNS-20 src/features/diary/use-day-removal.ts:58 (src/features/*/use-*.ts)
- last seen: 2026-12-06T19:31:59Z

### L-015 - When one handler is shared by several buttons, press each button in a test and assert every side effect; counting the buttons does not prove which handler they call.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `components` · harmful: 0
- features: diary-unschedule
- evidence: V07 V08 src/features/diary/components/day-detail.tsx:89,96 (components)
- last seen: 2026-12-06T19:47:33Z

### L-016 - When an AC is about a layout's options, mount the real layout in the test instead of overriding it with a Slot.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `routes` · harmful: 0
- features: navigation-ux
- evidence: M7 src/app/_layout.tsx:30; tests/routes/stack-roots.test.tsx:33 (routes)
- last seen: 2026-12-06T22:11:25Z

### L-017 - Assert the effective value the user sees (the pushed screen's option), not only the source it is derived from.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `navigation` · harmful: 0
- features: navigation-ux
- evidence: M13 src/app/(tabs)/diario/[date].tsx:60; tests/routes/diario-date.test.tsx:343 (navigation)
- last seen: 2026-12-06T22:11:25Z

### L-018 - When an AC names a platform-specific icon, assert which icon renders on each platform, not only the label and size.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: navigation-ux
- evidence: NAV-10 tests/ui/stack-header.test.tsx:53-68 (ui)
- last seen: 2026-12-06T22:11:25Z

### L-019 - When a state depends on a second read, show loading until that read answers instead of rendering the unknown fallback that later flips.
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `routes` · harmful: 0
- features: home-dashboard
- evidence: HOME-05/HOME-06 use-home.ts:42 (routes)
- last seen: 2026-12-06T22:39:43Z

### L-020 - Scan every file of a feature folder for hard-coded colors, not only the screen file.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `theme` · harmful: 0
- features: home-dashboard
- evidence: M29 tests/auth/home-screen.test.tsx:209 (theme)
- last seen: 2026-12-06T22:39:43Z

### L-021 - Pin the time zone to one that observes DST in jest setup, or clock-change tests prove nothing on a no-DST host.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: home-dashboard
- evidence: M26 tests/home/week.test.ts:57 (tests)
- last seen: 2026-12-06T22:39:43Z

### L-022 - Assert the theme token applied at the screen that maps a domain value to a color, not only in the generic chart component.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `charts` · harmful: 0
- features: evolution
- evidence: M29 training-view.tsx:30 (EVO-03) (charts)
- last seen: 2026-12-06T23:29:36Z

### L-023 - Test a size cap or limit at the component that applies it, not only on the pure function.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `charts` · harmful: 0
- features: evolution
- evidence: M30 training-view.tsx:170 (EVO-23) (charts)
- last seen: 2026-12-06T23:29:36Z

### L-024 - Assert the 44 pt minimum touch target with a style test for every new pressable component.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: evolution
- evidence: M33 segmented-control.tsx:68 (EVO-21) (ui)
- last seen: 2026-12-06T23:29:36Z

### L-025 - Test both bounds of every range validator, including a negative value for a non-negative field.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `forms` · harmful: 0
- features: evolution
- evidence: M22 domain/body.ts:114 (EVO-13) (forms)
- last seen: 2026-12-06T23:29:36Z

### L-026 - Cover the fallback branch of every nullish default with a test where the primary value is null.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `screens` · harmful: 0
- features: evolution
- evidence: M32 body-view.tsx:81 (EVO-08) (screens)
- last seen: 2026-12-06T23:29:36Z

### L-027 - Validate date-like strings in response schemas so a malformed value becomes invalid_response instead of a render crash.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `endpoints` · harmful: 0
- features: evolution
- evidence: EVO-22 line-chart.tsx:63 (probe: date 'abc' crashes the chart) (endpoints)
- last seen: 2026-12-06T23:29:36Z

### L-028 - Before writing explanatory copy about a server metric, run the server calculation on empty, short and stale histories and compare the rounded value shown with the thresholds stated.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `copy` · harmful: 0
- features: evolution-clarity
- evidence: ECL-02 ECL-03 copy.ts:95 (server claims) (copy)
- last seen: 2026-12-07T00:46:35Z

### L-029 - Test a fixed axis tick count over many maxima, not only round ones.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `charts` · harmful: 0
- features: evolution-clarity
- evidence: ECL-05 scale.ts:40 (charts)
- last seen: 2026-12-07T00:46:35Z

### L-030 - While a write is in flight, block every way of leaving its form or report the failure on the screen that remains.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `forms` · harmful: 0
- features: evolution-clarity
- evidence: ECL-13 probe: failure after leaving the form (forms)
- last seen: 2026-12-07T00:46:35Z

### L-031 - Pair every network-only proof rule with a negative test using data read from the stored copy.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `offline-cache` · harmful: 0
- features: evolution-clarity
- evidence: M17 evolution-screen.tsx:124 (offline-cache)
- last seen: 2026-12-07T00:46:35Z

### L-032 - Spy on the console in the screen and endpoint flows that handle personal values, not only in the hook with the endpoint mocked.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `privacy` · harmful: 0
- features: evolution-clarity
- evidence: M19 measurement-form.tsx:233 (privacy)
- last seen: 2026-12-07T00:46:35Z

### L-033 - Assert each UX side effect recorded in the spec assumptions, such as scrolling, not only the acceptance criteria.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `screens` · harmful: 0
- features: evolution-clarity
- evidence: M22 evolution-screen.tsx:87 (screens)
- last seen: 2026-12-07T00:46:35Z

### L-034 - State exact thresholds and boundary inclusion in the criterion whenever the screen explains a classification.
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `spec` · harmful: 0
- features: evolution-clarity
- evidence: ECL-03 spec.md thresholds (spec)
- last seen: 2026-12-07T00:46:35Z

### L-035 - Assert every sentence the spec requires in a help text, including those only in the assumptions table.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `copy` · harmful: 0
- features: evolution-clarity
- evidence: ECL-03 copy.ts:102-114 assumption 53 (copy)
- last seen: 2026-12-07T01:10:56Z

### L-036 - A cancelled query still runs its fetcher, so never let a read started before a confirmed write refresh the stored copy.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `offline-cache` · harmful: 0
- features: evolution-clarity
- evidence: ECL-12 use-measurement-action.ts:67 probe: old read rewrites the copy (offline-cache)
- last seen: 2026-12-07T01:10:56Z

### L-037 - Amend the spec or mark SPEC_DEVIATION in the same commit that changes a value fixed by a spec assumption.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `charts` · harmful: 0
- features: evolution-clarity
- evidence: assumption 40 scale.ts:37 chart-scale.test.ts:74 (charts)
- last seen: 2026-12-07T01:10:57Z

### L-038 - Assert that every control locked during a write is locked for each action and usable again after success.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `forms` · harmful: 0
- features: evolution-clarity
- evidence: N22 N21 N23 measurement-form.tsx:126,189,288 (forms)
- last seen: 2026-12-07T01:10:57Z

### L-039 - Time a stale-response test to land inside the window the guard protects, so removing the guard fails it.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `offline-cache` · harmful: 0
- features: evolution-clarity
- evidence: N28 use-measurement-action.ts:67 (offline-cache)
- last seen: 2026-12-07T01:10:57Z

### L-040 - Assert which icon each state draws, not only that some icon sits beside the title.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `screens` · harmful: 0
- features: evolution-clarity
- evidence: N05 N06 N07 training-view.tsx:340-342 (screens)
- last seen: 2026-12-07T01:10:57Z

### L-041 - In hook tests assert on the query cache right after act, since the rendered hook result updates one timer tick later and makes the test flaky.
- signal: `gate_fail` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: evolution-clarity
- evidence: tests/evolution/use-update-delete-measurement.test.tsx:208,237 (15 of 60 isolated runs failed) (tests)
- last seen: 2026-12-07T01:35:40Z

### L-042 - Keep an in-flight lock until the request settles, or disable the action that resets it while the request runs.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `sync` · harmful: 0
- features: garmin-connection
- evidence: GARM-12 garmin-screen.tsx:47 (sync)
- last seen: 2026-12-07T03:08:02Z

### L-043 - When a flow moves from the web to the app, search the UI copy and its tests for the old web instruction.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `ui-copy` · harmful: 0
- features: garmin-connection
- evidence: training-view.tsx:62 (ui-copy)
- last seen: 2026-12-07T03:08:02Z

### L-044 - Test that a layout mounts each new hook, entry card and route guard, not only mock them away in route tests.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `routes` · harmful: 0
- features: garmin-connection
- evidence: M06 M07 M08 (routes)
- last seen: 2026-12-07T03:08:02Z

### L-045 - Test a cancel or abort-signal protection with a read held open while the invalidating action runs.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `offline-cache` · harmful: 0
- features: garmin-connection
- evidence: M04 M05 sync.ts (offline-cache)
- last seen: 2026-12-07T03:08:02Z

### L-046 - Test a throttle that records attempts with a failing call, not only a successful one.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `sync` · harmful: 0
- features: garmin-connection
- evidence: M11 sync.ts (sync)
- last seen: 2026-12-07T03:08:02Z

### L-047 - State in the spec what a destructive action does to an operation that is already running.
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `spec` · harmful: 0
- features: garmin-connection
- evidence: GARM-12 (spec)
- last seen: 2026-12-07T03:08:02Z

### L-048 - Ship each UX or accessibility fix with a test that fails without it, including app-return refresh and iOS announcements.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: garmin-connection
- evidence: N14 N15 N16 hooks.ts (ui)
- last seen: 2026-12-07T03:20:53Z

### L-050 - Test an at-least-one rule with a mixed list, so replacing some with every fails.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `diary` · harmful: 0
- features: diary-history
- evidence: D22-B5 day-detail.tsx (diary)
- last seen: 2026-12-07T14:33:38Z

### L-051 - Test an absence rule with input that would show the content if the guard were removed.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `diary` · harmful: 0
- features: diary-history
- evidence: D22-B6 heart-rate-block.tsx (diary)
- last seen: 2026-12-07T14:33:38Z

### L-052 - Give each negative clause of an AC, such as nothing in logs or query keys, its own assertion.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `home` · harmful: 0
- features: home-dashboard
- evidence: HOME-18 use-home.ts (home)
- last seen: 2026-12-07T14:33:38Z

### L-053 - State in every affected AC which reads keep a block loading.
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `home` · harmful: 0
- features: home-dashboard
- evidence: HOME-10 use-home.ts (home)
- last seen: 2026-12-07T14:33:38Z

### L-054 - Before asserting that something is absent from logs or caches, wait until the data has reached the rendered hook.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `testing` · harmful: 0
- features: home-dashboard
- evidence: HOME-18 tests/home/use-home.test.tsx (testing)
- last seen: 2026-12-07T14:43:51Z

### L-055 - Check each privacy or storage clause of an AC against the native code of every platform, not only that the prop meant to deliver it is set.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: training-adjustments
- evidence: VID-12 video-player.tsx (ui)
- last seen: 2026-12-07T15:07:45Z

### L-056 - A one-call-at-a-time guard held in component state is lost when another view unmounts the component: keep it outside and test by leaving and returning during the call.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: profile-devices
- evidence: PROF-16 profile/polar.ts:20 (ui)
- last seen: 2026-12-07T15:54:08Z

### L-057 - Count password characters by code points as the server does, not by UTF-16 length, and test with characters outside the BMP.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `validation` · harmful: 0
- features: profile-devices
- evidence: PROF-09 profile/domain.ts:149 (validation)
- last seen: 2026-12-07T15:54:08Z

### L-058 - Prove a secret is never logged by spying the console through the real submit and endpoint, not by scanning one component source file.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `secrets` · harmful: 0
- features: profile-devices
- evidence: M4 endpoints/profile.ts:43 (secrets)
- last seen: 2026-12-07T15:54:08Z

### L-059 - For each guard that drops a late answer (other user, in-flight read), hold the promise in a test and release it after the state changed.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `async` · harmful: 0
- features: profile-devices
- evidence: M6 M7 profile/use-save-profile.ts:30 (async)
- last seen: 2026-12-07T15:54:08Z

### L-060 - State moved to a module store must be settled on every exit path, including a session change during the call: test sign out mid-call and sign in again.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `async` · harmful: 0
- features: profile-devices
- evidence: PROF-16 profile/polar.ts:36 (async)
- last seen: 2026-12-07T16:12:55Z

### L-061 - A per-user module store needs a test that renders as the second user while the first user's call is pending and after it answers.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `async` · harmful: 0
- features: profile-devices
- evidence: N2 N3 profile/polar.ts:59 (async)
- last seen: 2026-12-07T16:12:55Z

### L-062 - When one status line serves several actions, starting an action must clear the previous action's error, and test the sequence failure then other action
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `features` · harmful: 0
- features: polar-connection
- evidence: polar-card.tsx:57 PROF-16 (features)
- last seen: 2026-12-07T16:32:58Z

### L-063 - Assert every response field a rule depends on survives the Zod schema, since z.object drops unknown keys
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `services/endpoints` · harmful: 0
- features: polar-connection
- evidence: A22 services/endpoints/polar.ts:8 (services/endpoints)
- last seen: 2026-12-07T16:32:58Z

### L-064 - Test each app-open hook itself, not only the function it should call, when route tests mock the hook
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `features` · harmful: 0
- features: polar-connection
- evidence: A21 use-polar-auto-sync.ts:6 (features)
- last seen: 2026-12-07T16:32:58Z

### L-065 - Test a late failure as well as a late success from a previous session
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `features` · harmful: 0
- features: polar-connection
- evidence: A09 polar.ts:60 (features)
- last seen: 2026-12-07T16:32:58Z

### L-066 - Assert the in-progress and mutual disabled states of every button that starts a server action
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `features` · harmful: 0
- features: polar-connection
- evidence: A15 A16 A23 polar-card.tsx:109 (features)
- last seen: 2026-12-07T16:32:58Z

### L-067 - Name the exact step that refuses a replayed request in the acceptance test
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `specs` · harmful: 0
- features: polar-connection
- evidence: POL-11 independent test (specs)
- last seen: 2026-12-07T16:32:58Z

### L-068 - Test every session guard and reread added by a fix, including with the card closed and with another student signed in
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `features` · harmful: 0
- features: polar-connection
- evidence: F08 F04 F10 features/profile/polar.ts:141 (features)
- last seen: 2026-12-07T16:43:50Z

### L-069 - A View that only carries accessibilityLiveRegion needs collapsable={false}, or Fabric flattens it and Android announces nothing
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `a11y` · harmful: 0
- features: hardening
- evidence: HARD-07 src/components/ui/status-message.tsx:33 (a11y)
- last seen: 2026-12-07T19:25:21Z

### L-070 - Announce every asynchronous result the criterion names, including status badges that change on their own
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `a11y` · harmful: 0
- features: hardening
- evidence: HARD-07 src/features/training/components/exercise-card.tsx:88 (a11y)
- last seen: 2026-12-07T19:25:21Z

### L-071 - Announce from the focused screen only, because visited tabs stay mounted and speak too
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `a11y` · harmful: 0
- features: hardening
- evidence: HARD-07 src/features/training/components/offline-banner.tsx:14 (a11y)
- last seen: 2026-12-07T19:25:21Z

### L-072 - Test a guard through the entry point that wires it, not only the function it calls
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `build` · harmful: 0
- features: hardening
- evidence: M03 app.config.js:5 (build)
- last seen: 2026-12-07T19:25:21Z

### L-073 - Assert the announcement on each screen the criterion names, not only on the shared component
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `a11y` · harmful: 0
- features: hardening
- evidence: M18-M22 offline-banner.tsx training-detail.tsx evolution-screen.tsx measurement-form.tsx (a11y)
- last seen: 2026-12-07T19:25:21Z

### L-074 - Test platform dependent tokens on both platforms and the touch size of every control the criterion covers
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: hardening
- evidence: M15-M17 day-picker.tsx:65 theme/tokens.ts:63 (ui)
- last seen: 2026-12-07T19:25:21Z

### L-075 - State each platform value in the acceptance criterion when the design uses a different number per platform
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `spec` · harmful: 0
- features: hardening
- evidence: HARD-09 (spec)
- last seen: 2026-12-07T19:25:21Z

### L-076 - When a criterion sets a minimum touch target, compute the width of multi-column grids on the narrowest supported screen, not only the heights
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `ui accessibility touch-targets` · harmful: 0
- features: hardening
- evidence: HARD-09 round 2: calendar day cell is 43.4 dp wide on a 360 dp Android (ui accessibility touch-targets)
- last seen: 2026-12-07T19:51:48Z

### L-077 - Test the wiring of a global hook at the layout that calls it, not only the hook alone
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests wiring hooks layout` · harmful: 0
- features: hardening
- evidence: N06: useOfflineAnnouncement call removed from tabs layout, suite green (tests wiring hooks layout)
- last seen: 2026-12-07T19:51:48Z

### L-078 - When one fix repeats on several call sites, assert it on every site, since an untested sibling survives
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests accessibility call-sites` · harmful: 0
- features: hardening
- evidence: M14b N11 N14 N18 N19: a shared behavior asserted on some call sites only (tests accessibility call-sites)
- last seen: 2026-12-07T19:51:48Z

### L-079 - Before writing a numeric exception into a criterion, compute the real size of every element the exception names
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `specs accessibility touch-targets` · harmful: 0
- features: hardening
- evidence: HARD-09 round 3: weekly chart columns are 16.6 to 18 dp at 90 days while the criterion exception promises 24 pt (specs accessibility touch-targets)
- last seen: 2026-12-07T20:17:44Z

### L-080 - Assert the announcement itself when a plain text is moved to the shared status component
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests accessibility announcements` · harmful: 0
- features: hardening
- evidence: H01 H02: StatusMessage replaced by Text in Garmin code prompt and personal data error, suite green (tests accessibility announcements)
- last seen: 2026-12-07T20:17:44Z

### L-081 - When a rule is split into two server flags, give each screen a case where the flags differ (started but not completed)
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests diary completion-rule` · harmful: 0
- features: diary-history
- evidence: DIARY-40 A07 A17 A19: Treinos, removal protection and recent list can use the old has_executions or completed field with suite green (tests diary completion-rule)
- last seen: 2026-12-07T20:17:44Z

### L-082 - A completion rule computed from editable definitions must say which version applies to past dates
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `specs backend history` · harmful: 0
- features: diary-history
- evidence: DIARY-40: completed is computed against the current template, so editing a training rewrites past days (specs backend history)
- last seen: 2026-12-07T20:17:44Z

### L-083 - A testID on an icon proves the branch ran, not which glyph is drawn, so assert the icon component when the shape carries the meaning
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests icons non-color-cues` · harmful: 0
- features: diary-history
- evidence: DIARY-40 round 2 A15: week marker icon swapped with the same testID, suite green (tests icons non-color-cues)
- last seen: 2026-12-07T20:23:44Z

### L-084 - Test a confirmation gate while a conflicting async action is in flight and then fails, not only when it succeeds.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `draft-store` · harmful: 0
- features: exercise-toggle
- evidence: TOG-10 draft-store.ts:279 (draft-store)
- last seen: 2026-12-08T01:39:20Z

### L-085 - Specify who wins between a local draft and a newer server record in both directions, and test the record that was added or removed on another device.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `local-store` · harmful: 0
- features: exercise-toggle
- evidence: TOG-09 draft-store.ts:95 (local-store)
- last seen: 2026-12-08T01:39:20Z

### L-086 - Test the root layout wiring of a session bound store by asserting the load and reset calls, not only by allowing the URL.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `routes` · harmful: 0
- features: app-settings
- evidence: M12 M13 M14 _layout.tsx (routes)
- last seen: 2026-12-08T01:39:20Z

### L-087 - Add an endpoint parsing test for every new optional response field, because Zod strips an unknown key silently.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `endpoints` · harmful: 0
- features: session-load
- evidence: L5 endpoints/diary.ts:16 (endpoints)
- last seen: 2026-12-08T01:39:20Z

### L-088 - Send only the fields the user changed, so an unloaded default never overwrites a stored choice.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `settings` · harmful: 0
- features: app-settings
- evidence: CONF-08 settings/store.ts:50 (settings)
- last seen: 2026-12-08T01:39:21Z

### L-089 - Date a server read by the moment the request started, not when the answer arrived, before letting it override a local change.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `offline-cache` · harmful: 0
- features: exercise-toggle
- evidence: TOG-09 queries.ts:79 (offline-cache)
- last seen: 2026-12-08T02:00:27Z

### L-090 - When a rule depends on a timestamp passed by a caller, test the caller passes it, not only the function with a hand made value.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `wiring` · harmful: 0
- features: exercise-toggle
- evidence: N5 N8 engine.ts:155 use-workout.ts:37 (wiring)
- last seen: 2026-12-08T02:00:27Z

### L-091 - When a fix changes how a stored value is dated or validated, search every writer of that stored key (background warm-ups included) and apply it to all of them, with one test per writer
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `offline-cache` · harmful: 0
- features: exercise-toggle
- evidence: T1 (offline-cache)
- last seen: 2026-12-08T02:19:35Z

### L-092 - A test for a guard on queued items must run the queue to confirmation and assert the final state, because the pending status alone can hide the damage done to the stored row
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `offline-queue` · harmful: 0
- features: exercise-toggle
- evidence: N3 (offline-queue)
- last seen: 2026-12-08T02:19:35Z

### L-093 - When a new waiting state blocks an action, test every transition that must release it (each kind of read answer and undo) and that its message goes away, not only that it blocks
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `offline-state` · harmful: 0
- features: exercise-toggle
- evidence: V5 (offline-state)
- last seen: 2026-12-08T02:31:39Z

### L-094 - Feed formatting tests with the format the app actually stores, not one already written the way the screen shows it
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `diary` · harmful: 0
- features: progression-summary
- evidence: M8 progress.ts:33 (diary)
- last seen: 2026-12-08T03:05:35Z

### L-095 - Assert the accessible prop when a criterion groups content for the screen reader, because getByLabelText passes without it
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: progression-summary
- evidence: M13 exercise-progress-list.tsx:27 (ui)
- last seen: 2026-12-08T03:05:35Z

### L-096 - Assert child order and column widths when a criterion depends on layout, not only that the content is present
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: progression-summary
- evidence: M11 M12 exercise-progress-list.tsx (ui)
- last seen: 2026-12-08T03:05:35Z

### L-097 - Test a new prop through the screen that passes it, not only the component that renders it
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `diary` · harmful: 0
- features: progression-summary
- evidence: M14 day-detail.tsx:100 (diary)
- last seen: 2026-12-08T03:05:35Z

### L-098 - Say in the criterion whether a registered value is shown verbatim or reformatted, and how a percentage rounds
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `specs` · harmful: 0
- features: progression-summary
- evidence: PROG-07 (specs)
- last seen: 2026-12-08T03:05:35Z

### L-099 - A state derived from a list that reloads before an action resolves must be tested during that reload, with a slow sibling query
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `training` · harmful: 0
- features: one-per-day
- evidence: ONE-05 training-detail.tsx:48 (training)
- last seen: 2026-12-08T03:17:45Z

### L-100 - Test an error message together with the reload it triggers, and again after the cause of the error is gone
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `training` · harmful: 0
- features: one-per-day
- evidence: ONE-06 training-detail.tsx:131 (training)
- last seen: 2026-12-08T03:17:45Z

### L-101 - Test the props a route passes to its screen, not only the screen with hand made props
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `routes` · harmful: 0
- features: one-per-day
- evidence: A7 A8 treinos/[cycleId]/[templateId].tsx:62-63 (routes)
- last seen: 2026-12-08T03:17:45Z

### L-102 - Add a test for every guard that hides a message right after a successful action
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: one-per-day
- evidence: A4 training-detail.tsx:48 (ui)
- last seen: 2026-12-08T03:17:45Z

### L-103 - When a new training kind has no exercise rows, make every rule derived from rows read its own record too
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `diary` · harmful: 0
- features: free-training
- evidence: FREE-15 G1 src/features/diary/domain/removal.ts:32 (diary)
- last seen: 2026-12-08T14:15:42Z

### L-104 - Derive pending from the outbox row, never from draft versions, because the queue version restarts after a confirmed send
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `outbox` · harmful: 0
- features: free-training
- evidence: FREE-10 G2 src/features/diary/use-day-detail.ts:129 (outbox)
- last seen: 2026-12-08T14:15:42Z

### L-105 - After a local write, invalidate every query that reads drafts, since the outbox notifies nothing while offline
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `outbox` · harmful: 0
- features: free-training
- evidence: FREE-10 G3 src/features/free-training/use-free-workout.ts:46 (outbox)
- last seen: 2026-12-08T14:15:42Z

### L-106 - Test device records through the screen that writes them and then the screens that read them, not only with seeded rows
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: free-training
- evidence: M08 M02 M17 free-training (tests)
- last seen: 2026-12-08T14:15:42Z

### L-107 - Exercise every action named in a test title, including retry after a refused send
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: free-training
- evidence: M07 free-training (tests)
- last seen: 2026-12-08T14:15:42Z

### L-108 - When a criterion quotes UI text for more than one screen, say which text each screen shows
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `spec` · harmful: 0
- features: free-training
- evidence: FREE-03 (spec)
- last seen: 2026-12-08T14:15:42Z

### L-109 - Give each fix of a verification gap a test that fails without it before reporting the gap closed
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: free-training
- evidence: R3 R5 round 2 free-training (tests)
- last seen: 2026-12-08T14:31:43Z

### L-110 - Assert the navigation stack state (router.canGoBack or router state), not only the pathname, when a spec action must pop a screen
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `routes` · harmful: 0
- features: password-reset
- evidence: password-reset M24 M33 (routes)
- last seen: 2026-12-16T16:45:11Z

### L-111 - State in the spec what a resend wait blocks (same input or any input) and what the disabled button shows
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `forms` · harmful: 0
- features: password-reset
- evidence: password-reset PWRESET-06 (forms)
- last seen: 2026-12-16T16:45:11Z

### L-112 - Assert the logical parent passed to the stack header on every new pushed screen, not only its title.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `routes` · harmful: 0
- features: watch-home
- evidence: M25 watches-screen.tsx:21 (WATCH-06) (routes)
- last seen: 2026-12-16T16:50:26Z

### L-113 - For a criterion about returning to an earlier state, render the first state, change the data and assert the screen after the change.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: watch-home
- evidence: M24 watches-card.tsx:26 (WATCH-11) (ui)
- last seen: 2026-12-16T16:50:26Z

### L-114 - State whether an offline rule covers only the running session or also a cold start when the data is not persisted.
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `offline-cache` · harmful: 0
- features: watch-home
- evidence: watch-home edge case offline, spec.md Edge Cases (offline-cache)
- last seen: 2026-12-16T16:50:26Z

### L-115 - Use values in the server's real format in test fixtures, such as activity codes, never the display label
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: share-completed-workout
- evidence: SHARE-20, src/features/share/domain/day-share.ts:72 (tests)
- last seen: 2026-12-16T19:30:17Z

### L-116 - Assert each visual variant's text alternative against what that variant actually draws
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `accessibility` · harmful: 0
- features: share-completed-workout
- evidence: SHARE-19, src/features/share/domain/share-data.ts:133 (accessibility)
- last seen: 2026-12-16T19:30:17Z

### L-117 - When a hidden view is captured or exported, assert which node and size the capture receives
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: share-completed-workout
- evidence: M6 M7, src/features/share/components/share-composer.tsx:100 (tests)
- last seen: 2026-12-16T19:30:17Z

### L-118 - State in the spec whether a user choice is remembered across openings or only for the current screen
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `spec` · harmful: 0
- features: share-completed-workout
- evidence: validation.md, share-composer.tsx:52 (spec)
- last seen: 2026-12-16T19:30:17Z

### L-119 - Prove that a fixed size layout keeps every block inside its safe area by measuring it with the longest inputs, not by asserting a container padding
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `art` · harmful: 0
- features: share-completed-workout
- evidence: SHARE-18, src/features/share/components/art/performance-art.tsx:85 (art) (+1 more)
- last seen: 2026-12-17T01:17:03Z

### L-120 - Assert the absence of a value only on a variant that draws it when present
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: share-completed-workout
- evidence: F08, tests/share/share-route.test.tsx:239 (tests)
- last seen: 2026-12-16T19:49:27Z

### L-121 - Give every guard added by a fix its own test that fails without the guard
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: share-completed-workout
- evidence: F11 src/features/share/use-share-day.ts:93, F29 src/app/(tabs)/diario/[date].tsx:31 (tests) (+1 more)
- last seen: 2026-12-17T02:18:31Z

### L-122 - State in the spec the longest server text a fixed size layout must hold
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `spec` · harmful: 0
- features: share-completed-workout
- evidence: SHARE-18, spec.md edge cases (spec)
- last seen: 2026-12-16T19:49:27Z

### L-123 - Run a size or layout assertion on every data variant that takes a different branch, not only on the fullest fixture
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `layout-tests` · harmful: 0
- features: share-completed-workout
- evidence: G07, G08 performance-art.tsx:21-28, share-art.test.tsx:51 (SHARE-18) (layout-tests)
- last seen: 2026-12-16T20:17:03Z

### L-124 - Clear a result message whenever the thing it reports on is replaced or changed, and test success then replace
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: share-completed-workout
- evidence: SHARE-16, src/features/share/components/share-composer.tsx:82 (ui)
- last seen: 2026-12-17T01:17:03Z

### L-125 - Assert every safe area edge of every visual variant, not only the bottom container
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `art` · harmful: 0
- features: share-completed-workout
- evidence: M11 M12 M13, photo-art.tsx:148 (art)
- last seen: 2026-12-17T01:17:03Z

### L-126 - Test a numeric limit with the first value past it, not only with far larger inputs
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: share-completed-workout
- evidence: M29, share-data.ts:91 (tests)
- last seen: 2026-12-17T01:17:03Z

### L-127 - Test each state reset and each per variant state by changing it first and then reading it after the switch
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: share-completed-workout
- evidence: M05 M08, use-student-photo.ts:64 (tests)
- last seen: 2026-12-17T01:17:03Z

### L-128 - List every number a visual variant may show, including the fallbacks used when a data source is absent
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `spec` · harmful: 0
- features: share-completed-workout
- evidence: SHARE-35 (spec)
- last seen: 2026-12-17T01:17:03Z

### L-129 - After changing size tiers of a fixed layout, compare every size with the previous values by rendering the longest capital names
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `share-art` · harmful: 0
- features: share-completed-workout
- evidence: src/features/share/components/art/performance-art.tsx:28 (share-art)
- last seen: 2026-12-17T01:56:45Z

### L-130 - After tightening a separator or parsing pattern, test every separator with and without surrounding spaces
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `share-rules` · harmful: 0
- features: share-completed-workout
- evidence: src/features/share/domain/share-data.ts:84 (share-rules)
- last seen: 2026-12-17T01:56:45Z

### L-131 - When a value moves to another data source, add that source to the refresh and failure checks that report on it
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `share-watch` · harmful: 0
- features: share-completed-workout
- evidence: src/features/share/use-share-day.ts:135 (share-watch)
- last seen: 2026-12-17T01:56:45Z

### L-132 - When a result message is tied to a snapshot of the inputs, include the data itself and keep failures visible after a change during the run
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `share-screen` · harmful: 0
- features: share-completed-workout
- evidence: src/features/share/components/share-composer.tsx:106 (share-screen)
- last seen: 2026-12-17T01:56:45Z

### L-133 - List every number a visual variant may show, including the fallbacks used when a data source is absent
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `share-art` · harmful: 0
- features: share-completed-workout
- evidence: src/features/share/domain/photo.ts:140 (share-art)
- last seen: 2026-12-17T01:56:46Z

### L-134 - Assert drawn content with text queries, not with a serialized tree that also holds the accessibility label
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: share-completed-workout
- evidence: tests/share/photo-art.test.tsx:115 (M37) (tests)
- last seen: 2026-12-17T01:56:46Z

### L-135 - When a value is added to an invalidation key, test each member by changing only it
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: share-completed-workout
- evidence: N03 N05 N06 N07 N09 src/features/share/components/share-composer.tsx:99 (tests)
- last seen: 2026-12-17T01:56:46Z

### L-136 - When widening a text separator, test it against the abbreviations users type, such as p/, c/ and e/ou
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `share-rules` · harmful: 0
- features: share-completed-workout
- evidence: src/features/share/domain/share-data.ts:84 (share-rules)
- last seen: 2026-12-17T02:18:31Z

### L-137 - Run a new parsing test with the rule it names removed, since an earlier cut or guard can make the input pass without that rule
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: share-completed-workout
- evidence: R04 R06, tests/share/share-data.test.ts:84-85 (tests)
- last seen: 2026-12-17T03:16:13Z

### L-138 - Press a locked control and assert that nothing changed, since a disabled accessibility state does not prove the press is blocked
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: share-completed-workout
- evidence: C15, src/features/share/components/share-composer.tsx:243 (ui)
- last seen: 2026-12-17T03:16:13Z

### L-139 - When a requirement says to exclude and also list a record, assert both in the final output, not in an intermediate structure
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `backend-reports` · harmful: 0
- features: partial-finish
- evidence: SRV-09 reports.py:865 (backend-reports)
- last seen: 2026-12-21T01:17:22Z

### L-140 - A new record field that the server can change must be re-read over a confirmed local draft: test the server disagreeing after confirmation
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `local-store` · harmful: 0
- features: partial-finish
- evidence: gap 1 draft-store.ts:140 (local-store)
- last seen: 2026-12-21T01:17:22Z

### L-141 - Test a timed delay just before and just after its limit
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: partial-finish
- evidence: A4 A5 NEXT-08 (ui)
- last seen: 2026-12-21T01:17:22Z

### L-142 - Test a cancel-on-gesture rule by firing the gesture event itself, not only the equivalent button
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: partial-finish
- evidence: A1 NEXT-09 (ui)
- last seen: 2026-12-21T01:17:22Z

### L-143 - When an action has a held path and a written path, test both from the screen
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `training` · harmful: 0
- features: partial-finish
- evidence: A2 NEXT-05 (training)
- last seen: 2026-12-21T01:17:22Z

### L-144 - A query scoped by cycle or owner needs a fixture with data outside the scope
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `backend` · harmful: 0
- features: partial-finish
- evidence: B6 SRV-12 (backend)
- last seen: 2026-12-21T01:17:22Z

### L-145 - Name the exact count, data scope and screen a criterion refers to
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `spec` · harmful: 0
- features: partial-finish
- evidence: SRV-09 frequency, SRV-12 cycle, SHOW-07 (spec)
- last seen: 2026-12-21T01:17:22Z

### L-146 - When a transition makes a record unconcluded again, reset every field that hangs on the conclusion (memory and draft), and test that the card accepts edits after it
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `training/draft-store` · harmful: 0
- features: partial-finish
- evidence: src/features/training/draft-store.ts unmarkExercise (training/draft-store)
- last seen: 2026-12-21T01:36:51Z

### L-147 - Assert a state reset through what the user can do next, not through a selector that already hides the field
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `training/tests` · harmful: 0
- features: partial-finish
- evidence: A11 tests/training/draft-store.test.ts:1217 (training/tests)
- last seen: 2026-12-21T01:36:51Z

### L-148 - State kept in module memory across screens must be cleared on sign out together with the stored rows
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `session/memory` · harmful: 0
- features: partial-finish
- evidence: src/features/training/draft-store.ts parkedByDb, src/features/training/sign-out.ts (session/memory)
- last seen: 2026-12-21T01:36:51Z

### L-149 - When a feature reorders or renames a control, rewrite the old position assertion and make sure it cannot pass on index -1 by asserting both labels exist.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests/share` · harmful: 0
- features: ux-simplification
- evidence: M3 day-detail.tsx:124 (tests/share)
- last seen: 2026-12-21T20:13:10Z

### L-150 - Test the hidden state of a conditional control in each state that hides it, not only the state where it shows.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `routes` · harmful: 0
- features: ux-simplification
- evidence: M9 training/[date].tsx:208 (routes)
- last seen: 2026-12-21T20:13:10Z

### L-151 - A spec rule on touch targets or reduced motion needs a test that asserts the style or prop value, since a role and label test does not catch a regression.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: ux-simplification
- evidence: M17 sheet.tsx:30, M18 sheet.tsx:68 (ui)
- last seen: 2026-12-21T20:13:10Z

### L-152 - When a criterion covers every new component, list the components and test each one for the property, not one representative.
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: ux-simplification
- evidence: UXS-39 (ui)
- last seen: 2026-12-21T20:13:10Z

### L-153 - When a criterion states a position or an order on screen, assert the order in the rendered tree, not only that each piece exists.
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `training` · harmful: 0
- features: ux-simplification
- evidence: UXS-08, UXS-27 (training)
- last seen: 2026-12-21T20:13:10Z

### L-154 - Test every new control on its screen, not only the storage behind it.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: workout-ui-tweaks
- evidence: WUI-10 settings-section.tsx (ui)
- last seen: 2026-12-27T02:46:57Z

### L-155 - When a hook takes a flag from its component, assert the behavior through the component too.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: workout-ui-tweaks
- evidence: M3 exercise-card.tsx (ui)
- last seen: 2026-12-27T02:46:57Z

### L-156 - Assert that a reused media player is rewound before each replay.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `audio` · harmful: 0
- features: workout-ui-tweaks
- evidence: M6 rest-sound.ts (audio)
- last seen: 2026-12-27T02:46:57Z

### L-157 - New app-only backend routes must require the app Bearer token and test a request without it
- signal: `ac_gap` · recurrence: 1 feature(s) · harmful: 0
- features: health-form-notices
- evidence: HFN-14 api/routes/student.py:15
- last seen: 2026-12-27T03:28:42Z

### L-158 - Test that a new component is rendered inside its host screen, not only in isolation
- signal: `surviving_mutant` · recurrence: 1 feature(s) · harmful: 0
- features: health-form-notices
- evidence: A14 A15
- last seen: 2026-12-27T03:28:42Z

### L-159 - Test a single-use claim by calling it twice, not only through the route that filters used rows first
- signal: `surviving_mutant` · recurrence: 1 feature(s) · harmful: 0
- features: health-form-notices
- evidence: B4 HFN-26
- last seen: 2026-12-27T03:28:42Z

### L-160 - When an edit can copy a record, assert that side effects point to the new id
- signal: `surviving_mutant` · recurrence: 1 feature(s) · harmful: 0
- features: health-form-notices
- evidence: B11 HFN-18
- last seen: 2026-12-27T03:28:42Z

### L-161 - Do not freeze form state from a cached read, wait for a fresh read before using ids that will be submitted
- signal: `ac_gap` · recurrence: 1 feature(s) · harmful: 0
- features: health-form-notices
- evidence: HFN-03 anamnesis-screen.tsx:61
- last seen: 2026-12-27T03:46:12Z

### L-162 - Test the failed refetch over cached data, not only the first load failure
- signal: `surviving_mutant` · recurrence: 1 feature(s) · harmful: 0
- features: health-form-notices
- evidence: M2 anamnesis-screen.tsx:62
- last seen: 2026-12-27T03:49:03Z

### L-163 - Assert the exact theme color of every element whose color the spec names.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: load-overview
- evidence: M2-M5 exercise-progress-list.tsx:24,25,70,99 (ui)
- last seen: 2026-12-27T21:24:26Z

### L-164 - When a default picks the first item matching a rule, use a fixture whose first item does not match it.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: load-overview
- evidence: M1 progression-list.tsx:53 (ui)
- last seen: 2026-12-27T21:24:26Z

### L-165 - To prove a control does not open something, press it and assert nothing opened.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: load-overview
- evidence: M16 training-field.tsx:47 (ui)
- last seen: 2026-12-27T21:24:26Z

### L-166 - Test count sentences with zero and one so noun and verb agreement are checked.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `copy` · harmful: 0
- features: load-overview
- evidence: CRG-20 progress.ts summarizeProgress (copy)
- last seen: 2026-12-27T21:24:26Z

### L-167 - State in the spec the sort direction for negative values, the singular form and any formatting applied to registered text.
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `spec` · harmful: 0
- features: load-overview
- evidence: CRG-18, CRG-19, CRG-20 load-overview/spec.md (spec)
- last seen: 2026-12-27T21:24:26Z

### L-168 - When a parent screen test mocks a new component away, add one test that asserts the screen really renders it
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests/screens` · harmful: 0
- features: app-update-notice
- evidence: M1 src/features/home/components/home-screen.tsx:67 (tests/screens)
- last seen: 2026-12-27T22:18:44Z

### L-169 - Test a read-on-focus by firing the captured focus callback after mount, never by mocking useFocusEffect as a mount effect only
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests/hooks` · harmful: 0
- features: app-update-notice
- evidence: M2 src/features/app-update/use-app-update.ts focus effect (tests/hooks)
- last seen: 2026-12-27T22:18:44Z

### L-170 - Test query failure paths also after a previous success, when cached data is still present
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests/hooks` · harmful: 0
- features: app-update-notice
- evidence: M9 src/features/app-update/use-app-update.ts:55 (tests/hooks)
- last seen: 2026-12-27T22:18:45Z

### L-171 - Assert the stacking style of an edge case about enlarged text, since no behavior test sees the layout
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests/ui` · harmful: 0
- features: app-update-notice
- evidence: M10 src/features/app-update/update-card.tsx:51 (tests/ui)
- last seen: 2026-12-27T22:18:45Z

### L-172 - End every allowlisted address in a guard test with a boundary so that a longer address does not pass
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests/guards` · harmful: 0
- features: app-update-notice
- evidence: G3 tests/build-guards.test.ts:49 (tests/guards)
- last seen: 2026-12-27T22:18:45Z

### L-173 - Test a binary-response request through the real auth interceptors with a 401 as bytes, so the token refresh still works
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `services/api` · harmful: 0
- features: student-report
- evidence: REL-03 src/services/endpoints/report.ts:25 (services/api)
- last seen: 2026-12-28T00:54:11Z

### L-174 - Assert the alert role or the announcement when an AC says a result is announced to the screen reader
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: student-report
- evidence: M7 report-screen.tsx:165 (ui)
- last seen: 2026-12-28T00:54:11Z

### L-175 - When an AC says a choice is kept, set every choice away from its default and assert each one
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `ui` · harmful: 0
- features: student-report
- evidence: M8 report-screen.tsx:83 (ui)
- last seen: 2026-12-28T00:54:11Z

### L-176 - Test cancelling during each await of an async flow, not only during the network request
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: student-report
- evidence: M9 report-screen.tsx:72 (tests)
- last seen: 2026-12-28T00:54:11Z

### L-177 - Make a file mock create the file on write, so a test can prove a late write is cleaned up
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: student-report
- evidence: M9b report-screen.tsx:74 (tests)
- last seen: 2026-12-28T01:01:15Z

### L-178 - Compare the age of every secondary read with the primary read before mixing their values on screen
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `evolution` · harmful: 0
- features: evolution-insights
- evidence: EVI-22 training-view.tsx:58 (evolution) (+1 more)
- last seen: 2026-12-28T00:52:18Z

### L-179 - Derive wording about today from the current day, never from the day a stored copy was read
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `evolution` · harmful: 0
- features: evolution-insights
- evidence: ECL-06 insights.ts:40 (evolution)
- last seen: 2026-12-28T00:40:41Z

### L-180 - Apply every exclusion rule of a chart to its screen reader summary too
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `accessibility` · harmful: 0
- features: evolution-insights
- evidence: EVI-10 charts.ts:151 (accessibility)
- last seen: 2026-12-28T00:40:41Z

### L-181 - When replacing a chart component, port the assertions of the deleted tests before deleting them
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `charts` · harmful: 0
- features: evolution-insights
- evidence: M21-M24 weeks-chart.tsx (charts)
- last seen: 2026-12-28T00:40:41Z

### L-182 - State which timestamp decides that a read is older than another
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `specs` · harmful: 0
- features: evolution-insights
- evidence: EVI-22 (specs)
- last seen: 2026-12-28T00:40:41Z

### L-183 - Date every read by its own fetch time, network reads included, since query data outlives the day it was read
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `evolution` · harmful: 0
- features: evolution-insights
- evidence: EVI-22 training-view.tsx:50 (evolution)
- last seen: 2026-12-28T00:59:25Z

## Quarantined (failed when applied - ignore)

A confirmed lesson that recurred alongside failure. Kept for the maintainer to review.

_none_
