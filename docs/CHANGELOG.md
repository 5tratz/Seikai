# Changelog

All notable changes are recorded here. Versions follow [SemVer](https://semver.org/); the app is
pre-1.0 until M10 completes.

## [0.2.0] — real Steam data — 2026-12-05

The first version that shows a real Steam library. It replaces the planned hosted-login milestone
with a local key mode, decided with the project owner on 2026-12-05: no server to run, and the key
lives in Windows Credential Manager instead of a backend.

### Added

- **Steam client** (`src/steam`): typed requests for GetPlayerSummaries, GetOwnedGames,
  GetSchemaForGame, GetPlayerAchievements, GetGlobalAchievementPercentagesForApp and
  ResolveVanityURL, over rustls, with a typed error taxonomy.
- **Verified privacy handling**: a private profile returns HTTP 403 with `playerstats.error`;
  an unreadable library returns an empty `response` object; a game without stats returns 400. Each
  maps to a distinct user-facing state instead of an empty screen.
- **Credential storage**: the user's own API key goes to Windows Credential Manager (via `keyring`),
  never to SQLite, logs or the frontend.
- **Sync pipeline** (`sync`, `repo`): library import, per-game schema/rarity/unlock sync, newly
  observed unlocks recorded as history events, stale achievements retired, unowned games pruned.
- **Schema migration 0002**: absolute avatar URL on `account`.
- **UI**: onboarding (profile + key), dashboard with real statistics, searchable/sortable/filterable
  library, game detail with achievement list, achievement explorer with locked/unlocked/hidden/rare
  filters, Steam profile screen, and settings for replacing the key.
- **Tests**: 11 Rust unit tests, 14 frontend tests, and 4 network-gated integration tests that run
  against the live Steam API (valid key, invalid key, private profile, full pipeline).

### Changed

- `Database` exposes `read`/`write` helpers so repositories own the SQL.
- Version is 0.2.0 across the app, installer and Cargo metadata.

### Security

- No Valve credential in the client bundle or repository; `.env.local` remains git-ignored.
- CSP allow-list extended for Steam artwork/CDN hosts only.
- Unlinking clears the credential and cascades away all cached player data.

### Notes

- Hosted Steam OpenID login is deferred (see `AUTHENTICATION.md`); it is not required for a working
  app and would add a server and a per-user proxy to Valve's quota.
- No incremental achievement progress exists in the Web API; none is shown.

## [0.1.0] — M1 project foundation — 2026-12-05

### Added

- pnpm workspace with `apps/desktop` (more packages arrive at M3).
- Tauri 2 shell (`app.seikai.companion`) with a strict CSP, a single `main` window and a minimal
  capability set (`core:default` only).
- React 19 + TypeScript + Vite 8 frontend with Tailwind CSS v4 design tokens (dark-first surfaces,
  violet accent, tabular numerals, custom scrollbars, focus rings).
- Application shell: 248 px navigation rail (Discover / Track / Complete / System), top bar with the
  current section, and 12 routes including game details, achievement explorer and a not-found screen.
- SQLite via `rusqlite` (bundled): WAL journal, foreign keys, 5 s busy timeout, `synchronous =
  NORMAL`, and an append-only migration runner keyed on `PRAGMA user_version`.
- Initial schema (`0001_init.sql`): 19 tables covering identity, catalogue, player state, tracking
  rules, sessions, progress history, notes, wishlist and API quota logging, plus 12 indexes.
- Typed IPC commands `app_info` and `database_health`, surfaced by a live **Local runtime** card on
  the Dashboard.
- Tests: 4 Rust tests (migration idempotency, expected tables, cascade-vs-reference deletion, on-disk
  WAL reopen) and 8 frontend tests covering the shell, navigation state and error formatting.
- Documentation set: brief, architecture, schema, Steam integration notes, UI system, roadmap.

### Security

- Steam Web API key and session secret live in git-ignored `.env.local`; `.env.example` documents the
  names only. The desktop client contains no Valve credential.
- No remote content, no `withGlobalTauri`, CSP denies inline scripts and object embedding.
