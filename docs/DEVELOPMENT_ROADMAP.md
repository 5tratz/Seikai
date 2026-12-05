# Development Roadmap

**Current version: 0.5.0 - live tracking, hunting, statistics, overlay and the first game adapter.** M0 and M1 were approved; the owner
then asked for a usable, shareable build, so the discovery half of M2/M4 plus the core of M5, M7 and
M9 landed ahead of the original order. Hosted login was replaced by a local key mode by decision of
2026-12-05.

## How we work

1. One coherent feature at a time, in small reviewable stages.
2. Before substantial changes, state which files will be created or modified.
3. Run the relevant checks (`pnpm typecheck`, `pnpm test`, `pnpm test:rust`, `pnpm clippy`) before
   declaring work complete.
4. Never present mock, placeholder or manually entered data as automatic Steam integration.
5. Never invent Steam API behaviour - verify against the live API and record it in
   [STEAM_INTEGRATION.md](STEAM_INTEGRATION.md).
6. Commit after each stable milestone and before risky refactors.

## Milestones

| # | Milestone | Status | Notes |
|---|---|---|---|
| M0 | Technical blueprint | ✅ Approved 2026-12-05 | Architecture, API feasibility, security model, data model, risks |
| M1 | Project foundation | ✅ Approved | Shell, navigation, SQLite schema, design tokens, installer pipeline |
| M2 | UI foundation | ✅ Core done | Onboarding, dashboard, library, game details, achievement explorer, hunting, live tracking, statistics, history, wishlist, profile, settings - all against real data rather than fixtures |
| M3 | Steam authentication | ⤼ Deferred | Replaced by local key mode (see [AUTHENTICATION.md](AUTHENTICATION.md)); hosted OpenID can be added later without touching the data layer |
| M4 | Steam data integration | ✅ Core done | Profile, library, schema, unlock state, global rarity; caching, error taxonomy, on-demand reads. Per-game statistics are only read when a game publishes them |
| M5 | Tracking engine | 🟡 Core done | Registry detection, session lifecycle including crash recovery, quota-aware unlock polling, Tauri events, Windows notifications. Process-path fallback and explicit quota accounting remain |
| M6 | First game integration | 🟡 First adapter done | Stardew Valley reads its own save file through the adapter framework: 9 declared rules, labelled "detected", zero API cost. Further games are one module each - see [GAME_INTEGRATIONS.md](GAME_INTEGRATIONS.md) |
| M7 | Achievement hunting | 🟡 Core done | Pin/unpin, manual counters with units and targets, notes, cross-game hunting screen. Roadmaps and recommendations remain |
| M8 | Desktop experience | 🟡 Nearly done | Unlock notifications, preferences and the compact overlay shipped. Tray icon and autostart remain |
| M9 | Statistics & polish | 🟡 Partial | Statistics, history and wishlist shipped. Retention rollups, performance pass, accessibility audit and light theme remain |
| M10 | Release preparation | ⬜ | Security review, CI, code signing, updater + `latest.json`, privacy policy, release checklist. Installer already builds |

## 0.3.0 - what is implemented

- **Live tracking**: reads the app id Steam publishes, opens and closes sessions, recovers sessions
  left open by a crash, polls unlock state on a configurable 60/120/300 s cadence only while a game
  runs, and shows a Windows notification when an unlock is observed.
- **Session history**: per-game sessions with duration, detection source and close reason.
- **Achievement hunting**: pin achievements from the game page or explorer, add a note, and track a
  manual counter (current / target / unit). Manual values are labelled manual everywhere.
- **Statistics**: completion distribution across six bands, rarest unlocks by global percentage,
  playtime leaders, and 12 weeks of unlock activity.
- **History**: unlocks and sessions grouped by day, with observation times stated plainly.
- **Wishlist**: local and private; add from a game page, remove from the list.
- **Settings**: tracking and notification preferences beside API key replacement.

## 0.3.0 - verification

| Check | Result |
|---|---|
| `pnpm typecheck` (TypeScript 5.9, strict) | pass |
| `pnpm test` (Vitest 5, jsdom) | 14 tests pass |
| `pnpm build` | pass |
| `cargo test` | 23 unit tests pass |
| `cargo test -- --ignored` | 4 live tests pass against the real Steam API |
| `cargo test --test live_adapter` | reads the real 2.9 MB Stardew save on this PC |
| `cargo clippy --all-targets -- -D warnings` | clean |
| `cargo fmt --check` | clean |
| `pnpm dist` (NSIS installer) | builds |

## Known gaps

- The assembled desktop window cannot be verified by the development agent: its shell denies the
  named pipes Chromium/WebView2 require. Run the installer or `pnpm tauri dev` to confirm visually.
- One adapter (Stardew Valley) ships; other games still show no automatic incremental progress until
  they get one. That remains the product's defining gap outside Stardew.
- Overlay, tray and autostart are outstanding (M8).
- Statistics charts are CSS bars, not a chart library.
- The installer is unsigned and will trigger SmartScreen until M10.
