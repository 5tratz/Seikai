# Changelog

All notable changes are recorded here. Versions follow [SemVer](https://semver.org/); the app is
pre-1.0 until M10 completes.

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
  WAL database reopen) and 8 frontend tests covering the shell, navigation state and error formatting.
- Documentation set: brief, architecture, schema, Steam integration notes, UI system, roadmap.

### Security

- Steam Web API key and session secret live in git-ignored `.env.local`; `.env.example` documents the
  names only. The desktop client contains no Valve credential.
- No remote content, no `withGlobalTauri`, CSP denies inline scripts and object embedding.

### Notes

- No Steam data is fetched yet. Unbuilt screens are explicitly labelled "Not built yet" rather than
  populated with demo data.
