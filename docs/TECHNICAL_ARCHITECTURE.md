# Technical Architecture

Status: 0.2.0 - Steam data is live through a local key. The hosted backend described below is
**deferred** (see [AUTHENTICATION.md](AUTHENTICATION.md)); no server exists today.

## 1. Shape

One deployable, local-first: the UI works from SQLite and only uses the network to refresh from Valve.

```
React 19 (WebView2)  ──invoke/events──  Rust core (Tauri 2)  ──HTTPS/rustls──  Steam Web API
                                           │                  (user's own key)
                                           └── SQLite (local)
```

| Layer | Responsibility | Must never |
|---|---|---|
| React | Screens, state, presentation | Construct Steam URLs, hold credentials, own business rules |
| Rust core | Steam client, sync, persistence, notifications, overlay | Trust unvalidated IPC input |
| SQLite | Cache, history, preferences, notes | Store the API key or be the only copy of anything irreplaceable |

### Why Rust owns the data path

Every Steam call and every write goes through Rust. The webview can only call a small set of typed
commands, so an XSS in a game title or persona name cannot reach the network or the filesystem.
It also means tracking keeps working while the window is hidden or the UI is busy.

### Why there is no backend (yet)

The M0 blueprint called for one, for two reasons: server-side OpenID verification, and keeping the
Steam API key out of the distributed client. Local key mode satisfies both without a server - the key
is the *user's own*, stored in Windows Credential Manager, and identity comes from Valve's response
rather than from client input. A hosted login can be added later as an optional path; the Steam
client and repositories are already independent of how the key was obtained.

## 2. Repository layout

```
apps/desktop/
  src/                      React: app/ components/ features/ services/ lib/ styles/ types/
  src-tauri/
    src/commands/           IPC surface: thin, validated, serialisable errors
    src/database/           connection, pragmas, migration runner
    src/steam/              (M4) typed Web API client, cache, quota
    src/tracking/           (M5) detector, engine, scheduler, events
    src/integrations/       (M6) GameAdapter implementations
    src/notifications/      (M8) toasts, overlay
    migrations/             append-only numbered SQL
    capabilities/           window permission sets
apps/api/                   (M3) Fastify backend
packages/contracts/         (M3) shared DTOs and event types
docs/
```

## 3. Data flow

1. UI calls a command such as `get_library` through `services/*.ts`.
2. Rust validates input, reads from SQLite, and returns a typed payload.
3. Missing or stale data triggers a refresh through the Steam client (M4), which writes to SQLite
   **before** returning, so the UI never sees data that is not persisted.
4. Live tracking emits Tauri events (`tracking://progress`, `tracking://unlock`, …); the frontend
   invalidates the affected queries only.

Persist-then-emit is deliberate: a crash between the two loses an animation, not history.

## 4. Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Desktop shell | Tauri 2.13 | Small binaries, Rust backend, WebView2 already installed |
| Frontend | React 19 + TS + Vite 8 + Tailwind 4 | Requested stack; tokens in CSS, no config file |
| Routing | `HashRouter` | The production bundle is static under a custom protocol; hash routes need no rewrite rules |
| SQLite access | `rusqlite` (bundled) behind Rust repositories | Transactions, FTS5, type safety; no SQL in the frontend; avoids `tauri-plugin-sql`'s higher MSRV |
| Migrations | Hand-rolled runner on `PRAGMA user_version` | ~30 lines, no compatibility matrix, one transaction per migration |
| Backend | None in 0.2.0; optional hosted OpenID later | Become a requirement for the app to work |
| Secrets | OS keyring for the user's own key; none in the bundle | Ship any Valve credential |
| Progress | Explicit provenance per value | The API has no incremental counters; honesty is a hard requirement |
| Overlay | Tauri window, borderless-windowed only | Exclusive fullscreen cannot be covered; no injection, ever |

## 5. Security posture

- CSP: no inline scripts, no objects, no frames; images only from self and Steam CDNs.
- Capabilities: the main window gets `core:default` only; permissions are added per feature.
- `withGlobalTauri` stays off; the frontend imports the API module directly.
- Commands return `{ code, message }`; internal error strings never reach the UI raw.
- Local database holds no credentials. Session tokens live in Windows Credential Manager (M3).
- No analytics or telemetry. Any future collection is opt-in and documented.

## 6. Performance targets

| Metric | Target | Enforced from |
|---|---|---|
| Cold start to interactive shell | < 2 s | M9 |
| Idle CPU while no game runs | < 1 % | M5 |
| Memory (app, no game running) | < 250 MB | M5 |
| Library render (1,000 games) | 60 fps scrolling | M2 |

Polling is budgeted, not continuous: nothing is fetched unless a session is open or the user asks.

## 7. Open questions

- Hosting for the backend (M3) - not yet decided.
- Whether to offer a self-host/local-key mode for users who dislike a hosted service (M3 review).
- First game adapter choice (M6) - decided against the criteria in
  [GAME_INTEGRATIONS.md](GAME_INTEGRATIONS.md).
