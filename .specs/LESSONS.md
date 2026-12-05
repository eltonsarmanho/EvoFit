# LESSONS - auto-maintained by scripts/lessons.py

> Machine-owned. Do NOT hand-edit. Changes are overwritten on the next `lessons.py` write.
> Canonical state lives in `.specs/lessons.json`. Edit lessons only via the script.
> promote_threshold=2 distinct features · window_days=45 · quarantine_threshold=2

## Confirmed (load these at Specify/Design)

Corroborated across multiple features. Safe to apply as guidance.

_none_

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

## Quarantined (failed when applied - ignore)

A confirmed lesson that recurred alongside failure. Kept for the maintainer to review.

_none_
