# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repository is

EvoFit is the **mobile app** (React Native + Expo + TypeScript) of the EvoFit training-monitoring platform. It is the athlete-facing client: follow the prescribed training cycle, execute workouts at the gym (including with bad connectivity), browse the diary, and track progress. Trainer and admin management stays in the existing web app.

The app has **no backend of its own**. It consumes the FastAPI backend of the sibling repository `../DashboardMonitoramentoTreinos` (private), which also serves the Next.js web app and owns the single PostgreSQL database. Never create another backend, database, or business-rule copy here.

**Status:** Expo SDK 58 project with `mobile-auth` implemented (login, session restore, token refresh, logout, route guards; the home is a provisional placeholder) and `training-execution` implemented (offline outbox, workout execution at `training/[date]`, Treinos tab) and `training-adjustments` implemented and verified (remove a schedule, embedded exercise video) and `diary-history` implemented (Diário tab; pending independent verification) and `diary-unschedule` implemented (remove a schedule from the day; pending independent verification). Feature work follows the roadmap below.

## Commands

```bash
npm install
cp .env.example .env      # set EXPO_PUBLIC_API_URL (phone on same Wi-Fi: http://<LAN-IP>:8000/api); .env is gitignored
npx expo start --lan      # open in Expo Go (scan QR); add --tunnel if the phone is not on the same network
npm run typecheck         # tsc --noEmit
npm run lint              # expo lint
npm test                  # jest (jest-expo); single file: npx jest tests/env.test.ts ; by name: npx jest -t "<name>"
npx expo-doctor           # dependency/config diagnosis
```

- Always add packages with `npx expo install <pkg>` (resolves SDK-compatible versions). `react-test-renderer` must match the React version exactly (currently 19.3.0).
- Expo changes between SDKs: check `https://docs.expo.dev/versions/v58.0.0/` (and `AGENTS.md`) before using an Expo/RN API from memory.
- Run typecheck, lint and tests before declaring a task done. Tests live in `tests/` (jest config: `jest.config.js`, env stub: `tests/setup-env.js`); `@/` maps to `src/`.

## This repository is PUBLIC

- Never commit infrastructure details (server IPs, SSH, nginx, container names), vulnerability write-ups, audit reports, tokens, or `.env` files. Those live in the private repo under `Doc/MOBILE/`, which is the source for the plan, API mapping, auth design and infrastructure audit.
- The API base URL comes only from `EXPO_PUBLIC_API_URL` (see `.env.example`). No production URL in code.

## Workflow: spec-driven (`tlc-spec-driven` skill)

- Every feature goes Specify → (Design) → (Tasks) → Execute, with artifacts in `.specs/features/<feature>/` (`spec.md` with EARS acceptance criteria and requirement IDs, `design.md`, `tasks.md`, `validation.md`) and project decisions in `.specs/STATE.md` (`AD-NNN`).
- Do not implement anything without an approved spec. One atomic Conventional Commit per task. Tests derive from the acceptance criteria.
- Approving a spec authorizes local work only. `git push`, deploys, production database changes, and any change on the server require explicit user go-ahead.
- Feature roadmap (order): `backend-mobile-auth` (in the backend repo) → `mobile-foundation` → `mobile-auth` → `training-execution` → `diary-history` → `home-dashboard` → `evolution` → `profile-devices` → `ai-reports` → `hardening`.

## Implementation principles

- **Consistent:** follow the conventions and patterns already in the repo (tokens, hooks, repositories, error and message style) instead of inventing new ones.
- **Bug-free:** analyze before and after coding (edge cases, state transitions, failure paths, user scoping); the gate must pass, and a task is not done on a hunch.
- **Concise and token-efficient above all:** the smallest correct change, reuse existing code, no speculative abstractions, no duplicated logic. The same applies to the work itself: read only what the task needs, keep tool output and replies short.

## Backend facts that shape the app (verified 2026-12)

- Public API path: FastAPI `/api/*` is exposed as `<host>/dashboard/api/backend/*`. Local backend: `http://<LAN-IP>:8000/api`.
- **Identity:** the web's session mechanism (Auth.js cookies plus a `google_id` query parameter) is not used by the app. The app authenticates only with backend-issued tokens (`/api/auth/mobile/*`, feature `backend-mobile-auth`) and sends `Authorization: Bearer <jwt>`. A backend middleware derives the user from the token, so the app never sends `google_id` itself. Tokens live only in `expo-secure-store`.
- **Workout execution:** `GET /diary/exercises/{YYYY-MM-DD}` returns `schedule_id` and exercises with the suggested `weight` already resolved by the backend (do not recompute it). `POST /diary/exercise-executions` is an **idempotent upsert keyed by `(schedule_id, exercise_id)`**, which is the basis of the offline queue. Loads are strings; pyramid loads use the web convention `"10-20-30kg"`, and an empty string means bodyweight. There are no per-set rows in the backend. Per-set checkmarks and the rest timer are local UI state.
- Scheduling (`POST /diary/calendar/schedule`) requires connectivity: the backend validates the active cycle and returns 409 if the day already has executions.
- Do not call dead routes: `/training/*`, `/predictions/*`, `/polar/*` (Firestore, always 500), `/auth-nextauth/*`, and `/health-data/activities|daily-metrics|activity/{id}|body-composition`. Use `/health-data/raw-data`, `/charts/*` and `/body-composition/*`.
- AI reports (`/reports/generate-analysis`) are generated on demand and not persisted server-side. Device sync and reports are slow synchronous calls, so use long timeouts and a "processing" state.
- Polar and Garmin connection flows are web-only (OAuth callback to the web; Garmin requires the user's Garmin password). The app shows status and triggers sync, and opens the web for connect and disconnect.

## Architecture conventions (planned, see the private `Doc/MOBILE/PLANO_MOBILE.md`)

- Expo Router with routes in **`src/app/`** (not `app/`): `(auth)`, `(tabs)` with the tabs Início / Treinos / Diário / Evolução / Perfil, and `training/[date]` for workout execution. Keep non-route code outside `src/app/`.
- `src/config/env.ts` validates `EXPO_PUBLIC_API_URL` with Zod at import time (the app fails fast if it is missing or invalid). Only literal `process.env.EXPO_PUBLIC_*` references are inlined by Expo.
- The app is mobile-only (no web target).
- `src/services/api` holds the single Axios instance (Bearer and single-flight refresh interceptors). `src/services/endpoints/*` holds the typed domain calls, with responses validated by Zod. Screens never call HTTP directly: screens use feature hooks (`src/features/<domain>`), hooks use TanStack Query, and the queries call the endpoints.
- Zustand for session and UI state. `expo-sqlite` for the in-progress workout draft and the offline mutation queue. TanStack Query persistence for stale-while-offline reads, always labelled as stale. Never show "saved" before server confirmation.
- **Errors:** every HTTP error leaves `src/services/api` as an `AppApiError` (`kind`, `status`, `retryAfter`); screens, hooks and caches never see an `AxiosError` (AD-003). Only `src/services/api` and `src/services/endpoints` import `axios`.
- **Secrets:** the password and the tokens never go through `useMutation` or `useQuery`; secret flows are plain async functions with local state (AD-002). Nothing secret reaches logs, caches, route params or URLs.
- **Session:** the domain lives in `src/services/session` (manager, secure storage, schemas; it never imports `services/api`, effects are injected) and is composed in `src/features/auth/session.ts` (the single `sessionManager`, `useSession`, interceptor installation). Routes are guarded by session state in `src/app/_layout.tsx`.
- **Local persistent state (AD-004):** drafts, the send queue and stored responses live in SQLite (`src/services/local-store`), every row scoped by `user_id` and every repository function taking the user. Queries that fall back to a stored copy use `networkMode: 'always'` (otherwise TanStack pauses them offline) and mark data read from the copy as stale. Another user signing in erases the previous user's rows; a session that merely ends keeps them.
- **Outbox:** one queue item per `(schedule_id, exercise_id)`, sent oldest first through the idempotent upsert. `src/features/training/outbox` is the only place that confirms a send; "Salvo no servidor" is derived from a 2xx confirmation, never set by a screen. `useTrainingSync` (mounted in the authenticated tabs layout) takes the reference-counted outbox session and warms today's workout.
- **Sign-out gate:** the "Sair" button goes through `useSignOut`: with unsent records it offers "Tentar enviar agora" (online) or "Sair e descartar"; confirmed sign-out erases that user's local data.
- **Treinos tab:** the cycle list and training detail live in `src/app/(tabs)/treinos`; scheduling needs connectivity, executing opens `training/<date>`. Nothing in route params, query keys, logs or SQLite carries a token, the password or a load payload (TRAIN-38).
- **Destructive actions (AD-005):** the rule that protects student data lives on the server; the app only reflects it. Removing a schedule (`useUnscheduleTraining`) checks the device first (a concluded exercise of that date blocks it) and the server still refuses with 409 when the date has loads. The app shows "Remover agendamento" only when `scheduled_dates` comes in `cycle-trainings`, so an older backend hides it. Local copies of the date (stored workout, unconcluded drafts) are erased only after the server confirms.
- **Removal in the Diário:** the day screen offers "Remover agendamento" (`Button` variant `destructive`) through `useDayRemoval`, which reuses `useUnscheduleTraining`; `removalState` (`src/features/diary/domain/removal.ts`) shows it only when some training of `cycle-trainings` carries `scheduled_dates` (the server has the protection rule; the date need not be listed), no entry of the date has `has_executions`, no load is registered, pending or unreadable, and the device has nothing concluded for the date; otherwise the day says why in muted text ("Treino concluído", "ainda não está disponível", "não foi possível confirmar as cargas", "não foi possível confirmar agora") and nothing while loading. `removable` also needs `cycle-trainings`, the day (`exercises/{date}`) and its executions (`executionsSource`, its own origin) all read from the network (`unconfirmed` when any came from the stored copy, when the executions have no network data, or when a `cycle-trainings` reload failed over old data; `concluded` still holds with a copy); `unconfirmed` offers one "Tentar de novo" (shared with the copy label) that reloads the day and `cycle-trainings`, and the removal result message stays visible even if the day reload fails. After success the month of the date is reloaded and its stored copy dropped.
- **Exercise video:** `classifyVideoUrl` (`src/features/training/domain/video.ts`) is an allow-list: only `https` YouTube addresses with a valid 11-character id play in the card; other `https` addresses open in the system browser and non-`https` ones are ignored. The player (`react-native-youtube-bridge`, pinned to an exact version; `YoutubeView` with `useInlineHtml` over `react-native-webview`; mocked in `tests/setup-youtube.js`) receives only that validated `videoId`, never the address. It runs on the package's own inline page (default origin `https://localhost`, no `webViewUrl`; never use its hosted page or `useYoutubeOEmbed`), so the only domain contacted is YouTube's. There is no cookie-less mode (no `host` option, so the embed comes from `www.youtube.com`, not `youtube-nocookie.com`, and YouTube may store cookies): a recorded privacy trade-off; `incognito` and `thirdPartyCookiesEnabled: false` were reviewed and left off until tested on a device (design, "Auditoria do pacote"). `PLAYER_VARS` is constant: no autoplay, not muted, controls on, `playsinline: true` (plays inside the card on iOS; the student can enlarge it with YouTube's button). `isAllowedPlayerRequest` replaces the package's navigation filter and limits the WebView to `about:blank`, `about:srcdoc`, its own page (`PLAYER_BASE_URL`, exactly `https://localhost/`) and the embed `https://www.youtube.com/embed/<own id>` in any frame (Android always reports `isTopFrame` true); `originWhitelist` stays `['*']` so this filter decides (a narrower list would send `http:`/`intent:`/`vnd.youtube:` to `Linking.openURL` first); file access, popups and mixed content are off. The player closes (`player.destroy()` on unmount) when the exercise changes, the screen is left or the screen loses focus (`active` also needs `useIsFocused()`; it does not reopen by itself), playing needs connectivity, and a player that is not `ready` in 20 s counts as a failure. Any player `error` shows "Não foi possível carregar o vídeo (código N)." (N is `error.code`: YouTube 100, 101, 150, 152, 153 or the package's 1001, -2...; "sem código" otherwise) plus "Abrir vídeo" at once, without the 20 s. Only in `__DEV__` each failure logs one `console.warn` line `[video] erro <code|desconhecido|timeout>`, never an address, the id, a token or a payload.
- **Diário tab (read-only):** `src/app/(tabs)/diario` has the screen (Calendário | Progressão) and `diario/[date]` (day detail, which links to `training/<date>`). Reads go through `readThrough` (shared with Treinos) and are stored as `calendar:YYYY-MM` and `executions:<schedule_id>` in `response_cache`; only network and 5xx failures fall back to the copy, a 4xx or an invalid copy never does. A **registered load comes only from `exercise-executions`** (or from an unconfirmed local draft, shown as "Pendente de envio"); the suggested `weight` of `exercises/{date}` is never shown as a load. The server color `zone_color` is dropped: the zone chip uses the theme tokens `zone0..zone5`. The concluded mark and the Progressão list depend on `scheduled_dates` in `cycle-trainings`; without it the mark is hidden and Progressão says "Disponível depois da atualização do servidor.". Progressão loads only the concluded dates of the opened training, 3 sessions at a time (`useProgression`, local state), with a partial retry.
- **Brand: EvoFit.** All colors, typography and spacing come from tokens in `src/theme`. A visual-identity refresh is planned, so components must not hard-code colors.
- UI copy is in Brazilian Portuguese.
