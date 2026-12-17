# share-completed-workout Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path.

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/share-completed-workout/design.md`
**Status**: Fase 4 em andamento

---

## Test Coverage Matrix

> Generated from `CLAUDE.md`, `jest.config.js` and the tests in `tests/`.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Domain (rules) | unit | All branches, 1:1 to the ACs | `tests/share/*.test.ts` | `npx jest tests/share` |
| Endpoint | unit | Shape, missing values, errors | `tests/share/*.test.ts` | `npx jest tests/share` |
| Components and routes | component | Happy path, edge and error states | `tests/share/*.test.tsx` | `npx jest tests/share` |
| Config | none | Build gate only | - | - |

## Gate Check Commands

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After a task with tests | `npm run typecheck && npx jest tests/share tests/ui tests/diary` |
| Build | Config tasks and the last task | `npm run typecheck && npm run lint && npm test` |

---

## Execution Plan

### Phase 1: Art and output

```
T1 → T2 → T3 → T4
```

### Phase 2: Real data

```
T4 → T5 → T6
```

### Phase 3: Screens

```
T6 → T7 → T8
```

### Phase 4: Student photo and main items only

```
T8 → T9 → T10 → T11 → T12 → T13
```

---

## Task Breakdown

### T1: Art data and the three models

**What**: `ShareData`, the text rules and the three art components, without the watch brand.
**Where**: `src/features/share/domain/share-data.ts`
**Depends on**: None
**Requirement**: SHARE-04, SHARE-13, SHARE-14, SHARE-15, SHARE-18, SHARE-19, SHARE-20, SHARE-21, SHARE-22

**Done when**:

- [x] Art shows minutes, kcal and zone, never the watch brand or bpm
- [x] Gate check passes: quick

**Tests**: unit
**Gate**: quick
**Commit**: `feat(share): add the workout art models and their rules`

---

### T2: Sharing libraries

**What**: Install view-shot, sharing and media library for SDK 58, with write-only photo permission.
**Where**: `app.json`
**Depends on**: T1
**Requirement**: SHARE-05, SHARE-16

**Done when**:

- [x] Only the three libraries enter `package.json`
- [x] The build asks only to add photos
- [x] Gate check passes: build

**Tests**: none
**Gate**: build
**Commit**: `build(share): add the capture, share and gallery libraries`

---

### T3: Capture, share and save

**What**: PNG of 1080 wide from a view, the device share sheet and the gallery.
**Where**: `src/features/share/export.ts`
**Depends on**: T2
**Requirement**: SHARE-05, SHARE-07, SHARE-16, SHARE-17

**Done when**:

- [x] 1080 × 1920 or 1080 × 1080 asked on each platform
- [x] Failure, unavailable sharing and denied access have their own result
- [x] Gate check passes: quick

**Tests**: unit
**Gate**: quick
**Commit**: `feat(share): export the art to the share sheet and the gallery`

---

### T4: Preview screen component

**What**: Composer with the preview, the choices and a hidden full-size art for the export.
**Where**: `src/features/share/components/share-composer.tsx`
**Depends on**: T3
**Requirement**: SHARE-03, SHARE-06, SHARE-07, SHARE-08, SHARE-11, SHARE-12, SHARE-23

**Done when**:

- [x] The exported art follows the choices on screen
- [x] Gate check passes: quick

**Tests**: component
**Gate**: quick
**Commit**: `feat(share): preview the art and choose what goes on it`

---

### T5: Day rules

**What**: Pure functions that turn the loaded day into `ShareData`, or nothing when it is not concluded.
**Where**: `src/features/share/domain/day-share.ts`
**Depends on**: T4
**Requirement**: SHARE-01, SHARE-02, SHARE-09, SHARE-13, SHARE-20

**Done when**:

- [x] Concluded rule, sets, muscle groups, load increases and week position tested
- [x] Gate check passes: quick

**Tests**: unit
**Gate**: quick
**Commit**: `feat(share): build the art data from the concluded day`

---

### T6: Watch activity

**What**: Read the watch activities and pick the strength one of the date, with the zone of the calendar.
**Where**: `src/features/share/domain/watch.ts`
**Depends on**: T5
**Requirement**: SHARE-21, SHARE-22, SHARE-24, SHARE-25

**Done when**:

- [x] Longest strength activity, zone only when it is the calendar's own activity
- [x] Gate check passes: quick

**Tests**: unit
**Gate**: quick
**Commit**: `feat(share): pick the watch activity of the day`

---

### T7: Share route

**What**: `compartilhar/[date]` with loading, not concluded, error and the fetch of the watch data.
**Where**: `src/app/compartilhar/[date].tsx`
**Depends on**: T6
**Requirement**: SHARE-03, SHARE-10, SHARE-26

**Done when**:

- [x] Works from the stored copy offline
- [x] Gate check passes: quick

**Tests**: component
**Gate**: quick
**Commit**: `feat(share): add the screen that shares a concluded day`

---

### T8: Entry in the Diário

**What**: "Compartilhar treino" below "Abrir treino", removal of the prototype and the docs.
**Where**: `src/features/diary/components/day-detail.tsx`
**Depends on**: T7
**Requirement**: SHARE-01, SHARE-02, SHARE-09

**Done when**:

- [x] Button only on a concluded day
- [x] No prototype route or entry left
- [x] Gate check passes: build

**Tests**: component
**Gate**: build
**Commit**: `feat(diary): offer to share a concluded workout`

---

### T9: Only the main items on the art

**What**: Short headline, three muscle groups by number of exercises, three activities.
**Where**: `src/features/share/domain/share-data.ts`
**Depends on**: T8
**Requirement**: SHARE-18, SHARE-19, SHARE-27

**Done when**:

- [ ] A name over 40 characters shows its first items and "+N" on every model
- [ ] Gate check passes: quick

**Tests**: unit
**Gate**: quick
**Commit**: `feat(share): show only the main items on the art`

---

### T10: Camera and gallery

**What**: Picker library, permissions, the framing rules and the removal of the cached copy.
**Where**: `src/features/share/photo-source.ts`
**Depends on**: T9
**Requirement**: SHARE-31, SHARE-37, SHARE-38, SHARE-39

**Done when**:

- [ ] Only the picker libraries enter `package.json`
- [ ] Framing never leaves a gap
- [ ] Gate check passes: build

**Tests**: unit
**Gate**: build
**Commit**: `feat(share): pick a photo and frame it`

---

### T11: The four photo styles

**What**: Rodapé, Carimbo, Capa and Moldura over the photo, with their text alternative.
**Where**: `src/features/share/components/art/photo/photo-art.tsx`
**Depends on**: T10
**Requirement**: SHARE-30, SHARE-33, SHARE-35

**Done when**:

- [ ] Each style draws only the allowed data, inside the story bands
- [ ] Gate check passes: quick

**Tests**: component
**Gate**: quick
**Commit**: `feat(share): draw the four styles over the photo`

---

### T12: Minha foto on the screen

**What**: The switch, the empty state, the gestures, the controls and the export of the photo art.
**Where**: `src/features/share/components/share-composer.tsx`
**Depends on**: T11
**Requirement**: SHARE-28, SHARE-29, SHARE-30, SHARE-31, SHARE-32, SHARE-33, SHARE-34, SHARE-36, SHARE-37, SHARE-38, SHARE-39, SHARE-40

**Done when**:

- [ ] The flow works from the empty state to share and save
- [ ] Gate check passes: build

**Tests**: component
**Gate**: build
**Commit**: `feat(share): put the student photo on the workout art`

---

### T13: Records

**What**: Design notes, project guide and decision log.
**Where**: `.specs/features/share-completed-workout/design.md`
**Depends on**: T12
**Requirement**: SHARE-39

**Done when**:

- [ ] The guide describes the photo option and the main items rule

**Tests**: none
**Gate**: build
**Commit**: `docs(share): record the photo option`
