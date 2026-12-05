# Development Roadmap

**Current milestone: M1 complete (awaiting review).** M0 was approved on 2026-12-05; no milestone
starts before the previous one is reviewed.

## How we work

1. One coherent feature at a time, in small reviewable stages.
2. Before substantial changes, state which files will be created or modified.
3. Run the relevant checks (`pnpm typecheck`, `pnpm test`, `pnpm test:rust`, `pnpm clippy`) before
   declaring work complete.
4. Never present mock, placeholder or manually entered data as automatic Steam integration.
5. Never invent Steam API behaviour — verify against documentation and record it in
   [STEAM_INTEGRATION.md](STEAM_INTEGRATION.md).
6. Commit after each stable milestone and before risky refactors.

## Milestones

| # | Milestone | Status | Acceptance criteria |
|---|---|---|---|
| M0 | Technical blueprint | ✅ Approved 2026-12-05 | Architecture, API feasibility, security model, data model, risks and plan accepted |
| M1 | Project foundation | ✅ Built, awaiting review | Repo + git, toolchain pins, pnpm workspace, Tauri shell, design tokens, navigation with all routes, SQLite + migrations verified, scripts green, README and roadmap |
| M2 | UI foundation | ⬜ Next | Polished Dashboard, Library, Game Details, Achievements, Hunting, Live Tracking, Statistics and Settings using fixtures **clearly marked as demo data**; provenance badges, no-counter, privacy and offline states reachable; keyboard + contrast checks; screenshots reviewed |
| M3 | Steam authentication | ⬜ | Backend live on HTTPS; OpenID start/callback/verification with tests; one-time code + PKCE; tokens in Credential Manager; silent refresh; sign-out revokes and wipes; forged claimed_id, replayed code and state mismatch all rejected |
| M4 | Steam data integration | ⬜ | Profile, library, recent games, schema, unlock state, rarity and stats through the backend; typed clients, error taxonomy, TTL caching, quota accounting; real library renders with artwork; refresh + offline verified |
| M5 | Tracking engine | ⬜ | Session detection (registry, process fallback, manual); engine loop with jitter/backoff/budget; persistent snapshots and events; Tauri events; crash and restart recovery; 429 handling cannot corrupt state |
| M6 | First game integration | ⬜ | One game chosen against documented criteria; adapter implements the trait and declares capabilities/rules; a real in-game action becomes a labelled progress update end to end; fixture tests; limitations documented |
| M7 | Achievement hunting | ⬜ | Pin/unpin with ordering; manual counters and notes; hunting dashboard; roadmaps from real metadata only; provenance on every value |
| M8 | Desktop experience | ⬜ | Notifications for unlocks/milestones; optional compact overlay (borderless-windowed only); autostart, single instance, tray and background behaviour; preference persistence |
| M9 | Statistics & polish | ⬜ | History timeline, completion %, rarest achievements, trends; retention/rollup job; cold start < 2 s and idle CPU < 1 %; accessibility audit; all error states designed |
| M10 | Release preparation | ⬜ | Security review, CI test suite, signed NSIS + MSI, updater keys backed up, `latest.json` pipeline, privacy policy and Valve disclaimer, release checklist |

## M1 — what exists today

- Repository initialised with git, `.gitignore` (secrets, build output, local databases), `.editorconfig`,
  `rust-toolchain.toml` and a pnpm workspace.
- Tauri 2 shell: strict CSP, one window, minimal capabilities, `app_info` and `database_health` commands.
- SQLite: bundled engine, WAL, foreign keys, migration runner, 19-table initial schema.
- React shell: navigation rail, top bar, 12 routes, design tokens, and a live runtime card proving
  webview → IPC → SQLite works.
- Documentation: brief, architecture, schema, Steam integration, UI system, roadmap, changelog.

## M1 verification status

Automated checks, all passing on 2026-12-05:

| Check | Result |
|---|---|
| `pnpm typecheck` (TypeScript 5.9, strict) | pass |
| `pnpm test` (Vitest 5, jsdom) | 8 tests pass |
| `pnpm build` (Vite 8 production bundle) | pass, 345 kB JS / 20 kB CSS |
| `cargo test` | 4 tests pass (migrations, expected tables, cascades, on-disk WAL reopen) |
| `cargo clippy --all-targets -- -D warnings` | clean |
| `cargo fmt --check` | clean |
| Vite dev server on `127.0.0.1:1420` | serves the shell; Tailwind tokens compiled |

**Not verified:** the assembled desktop window. The agent's shell runs in a restricted sandbox that
denies the named pipes Chromium and WebView2 require, so no GUI can start there (`WebView2 error
0x8000FFFF`). The Rust setup path is covered by tests; the window itself needs one human run:

```powershell
pnpm tauri dev
```

Expected on first run: a 1440×900 dark window titled *Seikai*, the navigation rail, the Dashboard with
a green **Connected** badge, schema version `1 / 1`, 19 tables, journal mode `wal`, and a database at
`%APPDATA%\app.seikai.companion\seikai.db`.


## Known gaps at M1

- No Steam account, no Steam data, no backend. The Dashboard card is the only live data on screen.
- Light theme, notifications, overlay, tray and updater are deliberately absent until their milestones.
- `packages/contracts` and `apps/api` are created at M3, when there is something to share.
- ESLint/Prettier are not configured yet; `tsc`, `cargo clippy` and `cargo fmt` cover correctness now.
  Formatting/linting policy is an M9 polish task.
- E2E (WebdriverIO + `tauri-driver`) is introduced with the first real user journey in M3.
