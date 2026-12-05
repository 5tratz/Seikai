# Changelog

All notable changes are recorded here. Versions follow [SemVer](https://semver.org/); the app is
pre-1.0 until M10 completes.

## [0.5.0] — first game adapter (Stardew Valley) — 2026-12-05

### Fixed

- **Statistics crashed with `Invalid column type Null at index: 0, name: label`.** The weekly
  activity query labelled each bucket with `strftime('%d %b', MIN(occurred_at), 'unixepoch')`;
  wrapping an aggregate in `strftime` can yield a NULL label, which rusqlite refuses to read as a
  `String`. The query now returns `MIN(occurred_at)` as a `weekStart` timestamp and the UI formats the
  label, so no date formatting happens inside SQL. A regression test seeds an unlock event and asserts
  the week bucket carries a real timestamp.
- `session_minutes_today` used the same fragile `strftime('%s', …)` pattern and now uses
  `unixepoch(…)`.

### Added

- **Adapter framework** (`src/adapters`): a `GameAdapter` trait with declared capabilities, a status
  probe, and a registry keyed by AppID. Adding a game means adding one module.
- **Stardew Valley adapter** (AppID 413150): reads the newest local save from
  `%APPDATA%\StardewValley\Saves`, parse-only and offline. Nine declared rules — four money
  milestones, Mother Catch (fish caught), The Bottom (mine depth), Singular Talent and Master of the
  Five Ways (skill levels), and Moving Up (house upgrade).
- **Local progress storage**: `progress_snapshot` rows with `source = 'game_adapter'` and
  `confidence = 'detected'`, surfaced on the game page as "Detected (local save)" with a progress bar.
- **Honest omissions**: achievements needing distinct-item counts, story flags or inventory contents
  are deliberately not mapped, so they keep showing "no counter" instead of a wrong number.

### Tests

23 Rust unit tests (including save parsing from a fixture, malformed-save rejection and the
statistics regression), 14 frontend tests, 4 live Steam API tests, and a machine-local adapter test
that reads the real 2.9 MB save on this PC.

## [0.4.0] — compact overlay — 2026-12-05

### Added

- **Overlay window**: undecorated, transparent, always-on-top, click-through and hidden by default.
  It shows the running game and up to three pinned achievements with manual progress.
- **Overlay preference** persisted in `app_setting` and restored on the next launch, with a short
  delay so the webview has painted before the window is shown.
- **Overlay capability** (`capabilities/overlay.json`) scoping the second window to `core:default`.
- Toggle on the Live Tracking screen with an explicit note that it works over borderless-windowed
  games only.

### Notes

- The overlay is display-only by design: because it is click-through, it has no controls.
- It cannot appear over exclusive-fullscreen titles; Windows does not allow an ordinary top-level
  window there, and Seikai will not hook the render pipeline to fake it.

## [0.3.0] — live tracking, hunting, statistics — 2026-12-05

### Added

- **Running game detection** from `HKCU\Software\Valve\Steam\RunningAppID`, with the app id logged
  into a session row. Detection failure is a normal state, not an error.
- **Session lifecycle**: sessions open on game start, close on exit, replacement or app shutdown;
  sessions left open by a crash are closed on the next launch (`app_closed`).
- **Quota-aware unlock polling**: one `GetPlayerAchievements` call per interval (default 120 s,
  configurable 60/120/300 s) while a game is running, never while idle.
- **Unlock notifications** through Windows toast, with an on/off preference.
- **Tauri events** (`tracking://state`, `session-started`, `session-ended`, `unlock`,
  `engine-error`) consumed by the UI to invalidate only what changed.
- **Achievement hunting**: pin/unpin from the game page or explorer, per-achievement notes, and
  manual counters with a unit and target. Manual progress is labelled manual everywhere.
- **Statistics**: completion distribution, rarest unlocks by global percentage, playtime leaders and
  12 weeks of unlock activity.
- **History**: unlocks and sessions grouped by day; unlock times are observation times and say so.
- **Wishlist**: local, private, add from a game page, remove from the list.
- **Settings**: tracking and notification toggles alongside API key replacement.
- **Schema migration 0003**: `app_setting` key/value table.

### Changed

- `Live Tracking`, `Achievement Hunting`, `Statistics`, `Wishlist` and `History` screens replace their
  "not built yet" placeholders.
- Version is 0.3.0 across app, installer and Cargo metadata.

### Tests

18 Rust unit tests (settings, sessions, orphan recovery, pinning, manual counters, wishlist,
statistics, migrations, schema, cascades, WAL reopen), 14 frontend tests, and 4 live API
integration tests.

### Notes

- Chart rendering is CSS-based rather than Recharts: it needs no runtime dependency, and the shapes
  are simple bars. Revisit if richer visualisations land in M9.
- Windows toasts from an unpackaged development build may not appear; the installed app registers its
  AppUserModelID correctly.
- The compact overlay is still outstanding (M8).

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
