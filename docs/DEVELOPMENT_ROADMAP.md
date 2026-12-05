# Development Roadmap

**Current version: 0.2.0 — real Steam data.** M0 and M1 were approved; the owner then asked for a
usable, shareable build, so a deliberate vertical slice of M2 + M4 was delivered ahead of schedule
and the hosted-login milestone was replaced by a local key mode.

## How we work

1. One coherent feature at a time, in small reviewable stages.
2. Before substantial changes, state which files will be created or modified.
3. Run the relevant checks (`pnpm typecheck`, `pnpm test`, `pnpm test:rust`, `pnpm clippy`) before
   declaring work complete.
4. Never present mock, placeholder or manually entered data as automatic Steam integration.
5. Never invent Steam API behaviour — verify against the live API and record it in
   [STEAM_INTEGRATION.md](STEAM_INTEGRATION.md).
6. Commit after each stable milestone and before risky refactors.

## Milestones

| # | Milestone | Status | Notes |
|---|---|---|---|
| M0 | Technical blueprint | ✅ Approved 2026-12-05 | Architecture, API feasibility, security model, data model, risks |
| M1 | Project foundation | ✅ Approved | Shell, navigation, SQLite schema, design tokens, installer pipeline |
| M2 | UI foundation | 🟡 Core done | Onboarding, dashboard, library, game details, achievement explorer, profile, settings are built against **real** data rather than fixtures. Hunting, Live Tracking, Statistics, Wishlist and History remain "not built yet" |
| M3 | Steam authentication | ⤼ Deferred | Replaced by local key mode (see [AUTHENTICATION.md](AUTHENTICATION.md)) after the owner asked for something usable and shareable without hosting a server. Hosted Steam OpenID can be added later without changing the data layer |
| M4 | Steam data integration | 🟡 Core done | Profile, library, schema, unlock state and global rarity are live, with caching, error taxonomy and quota-aware on-demand reads. Per-game statistics are read only when a game publishes them; no incremental progress exists |
| M5 | Tracking engine | ⬜ Next | Session detection (Steam registry + process fallback), engine loop with jitter/backoff/budget, persistent snapshots, Tauri events, restart recovery |
| M6 | First game integration | ⬜ | One game with accessible legitimate progress data, implemented end to end against the adapter contract |
| M7 | Achievement hunting | ⬜ | Pin/unpin, manual counters, notes, hunting dashboard, roadmaps from real metadata only |
| M8 | Desktop experience | ⬜ | Notifications, optional compact overlay (borderless-windowed only), autostart, tray, preferences |
| M9 | Statistics & polish | ⬜ | History timeline, rarest achievements, trends, retention jobs, performance, accessibility |
| M10 | Release preparation | ⬜ | Security review, CI, code signing, updater + `latest.json`, privacy policy, release checklist |

## 0.2.0 — what is implemented

- **Connection**: profile + own API key, stored in Windows Credential Manager; the key is validated
  against Steam before anything is cached. No server.
- **Library**: owned games, playtime, last played, artwork, search, sort and filters; completion is
  shown only for games whose achievement list has been read.
- **Game detail**: header artwork, completion, achievement count, on-demand sync, privacy banner.
- **Achievements**: definitions with icons, hidden state, unlock state, unlock date and global
  rarity; filters for locked, unlocked, hidden and rare.
- **Dashboard**: games owned, achievements unlocked of those read, overall completion, perfect games,
  recently played, recent unlocks observed by Seikai.
- **History**: unlock events are recorded with the observation time.
- **Profile**: persona, avatar, SteamID64, visibility, link/sync timestamps, disconnect.
- **Settings**: replace the stored API key without losing history.

## 0.2.0 — verification

| Check | Result |
|---|---|
| `pnpm typecheck` (TypeScript 5.9, strict) | pass |
| `pnpm test` (Vitest 5, jsdom) | 14 tests pass |
| `pnpm build` | pass |
| `cargo test` | 11 unit tests pass |
| `cargo test -- --ignored` | 4 live tests pass against the real Steam API |
| `cargo clippy --all-targets -- -D warnings` | clean |
| `cargo fmt --check` | clean |
| `pnpm dist` (NSIS installer) | builds |

Live tests prove, against Valve's API: a valid key reads a profile, a rejected key maps to
`InvalidKey`, a private profile maps to `ProfileNotPublic`, and a full game sync caches definitions
and rarity while recording **zero** unlocks.

## Known gaps

- The assembled desktop window cannot be verified by the development agent: its shell denies the
  named pipes Chromium/WebView2 require. Run `pnpm tauri build` output or `pnpm tauri dev` to confirm
  the UI visually.
- No live tracking, notifications, overlay, or manual counters yet (M5–M8).
- Statistics screen is still a placeholder; the data it needs is already in SQLite.
- The installer is unsigned and will trigger SmartScreen until M10.
- `packages/contracts` is still unnecessary: there is exactly one consumer of the DTOs.
