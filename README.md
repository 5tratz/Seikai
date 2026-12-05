# Seikai

A Windows-first desktop companion for Steam achievements: explore your library, understand exactly
what remains, plan completion, and track progress - **only** where a real data source supports it.

> **Status: 0.0.1 - first public build.** Seikai reads your Steam library, achievements, unlock
> state and rarity, watches the game Steam is running, records sessions, notifies you on unlocks,
> shows a compact overlay with a global hotkey, reads **Stardew Valley's own save file** for real
> incremental progress, and checks GitHub for a newer release on launch. See
> [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md).

---

## Download

The installer and the portable executable are on the
[releases page](https://github.com/5tratz/Seikai/releases). The build is **unsigned**, so Windows
SmartScreen asks for confirmation: choose **More info**, then **Run anyway**. It needs the WebView2
runtime, which ships with current Windows 10 and 11.

Checksums for every asset are published with the release and in `release/SHA256SUMS.txt`.

---

## What this is (and is not)

- **It is** an achievement companion: your library, achievement definitions, rarity, completion
  percentages, unlock history, and a clear view of what remains.
- **It is not** an achievement viewer with invented progress. The Steam Web API exposes unlock
  state, definitions and global rarity, but **no per-achievement incremental counters**. Seikai shows
  a completion number only for games whose achievement list it has actually read, and labels unlock
  state as Steam-verified.

Read [the architecture](docs/TECHNICAL_ARCHITECTURE.md) before touching data flow, and
[the Steam integration notes](docs/STEAM_INTEGRATION.md) before adding any API call.

---

## Using Seikai

1. Launch the app. It asks for two things:
   - your **Steam profile** (URL, custom name, or 17-digit SteamID64),
   - your own **Steam Web API key** from <https://steamcommunity.com/dev/apikey> (free; any domain
     name works, e.g. `localhost`).
2. Set Steam → Profile → Edit Profile → Privacy Settings → **Game details: Public**. Without it Valve
   returns no library and Seikai will say so rather than pretending your library is empty.
3. Seikai verifies the key with Valve, stores it in **Windows Credential Manager**, imports your
   library, and opens the dashboard.

No account is created, nothing is uploaded, and no server is involved.

---

## Requirements

| Tool | Version | Notes |
|---|---|---|
| Windows | 10 1803+ / 11 | WebView2 is preinstalled on current builds |
| Node.js | 22+ (24 LTS recommended) | |
| pnpm | 10+ | `corepack enable` or `npm i -g pnpm` |
| Rust | 1.94+ (MSVC) | `rustup default stable-x86_64-pc-windows-msvc` |
| Visual Studio Build Tools | 2022/2026 | "Desktop development with C++" workload |
| WebView2 | Evergreen | [download](https://developer.microsoft.com/microsoft-edge/webview2/) if missing |

Verify Rust is the MSVC toolchain, not GNU: `rustup show active-toolchain` should contain
`windows-msvc`.

---

## Getting started

```powershell
pnpm install            # workspace dependencies
pnpm tauri dev          # run the desktop app (Vite + Rust, hot reload)
```

First Rust build downloads and compiles the Tauri dependency tree (several minutes). If your shell
cannot reach the crate registry through the system TLS stack, prime it once from an interactive
terminal:

```powershell
cargo fetch --manifest-path apps/desktop/src-tauri/Cargo.toml
```

### Useful scripts

| Command | Purpose |
|---|---|
| `pnpm tauri dev` | Full desktop app with hot reload |
| `pnpm dev` | Frontend only in a browser (no native calls - the UI shows "Browser preview") |
| `pnpm build` | Type-check and build the web bundle |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Frontend unit tests (Vitest) |
| `pnpm test:rust` | Rust unit tests |
| `pnpm clippy` | Rust lints, warnings as errors |
| `pnpm fmt` | Rust formatting |

The Rust test and build steps need the web bundle to exist first, because `tauri::generate_context!`
embeds `apps/desktop/dist`. Run `pnpm build` before `pnpm test:rust` on a clean checkout.

---

## Project layout

```
apps/desktop
├─ src/                  React 19 + TypeScript
│  ├─ app/               shell, navigation, routing
│  ├─ components/        shared UI primitives
│  ├─ features/          one folder per screen
│  ├─ services/          typed wrappers around Tauri commands
│  ├─ lib/               utilities
│  └─ styles/            design tokens (Tailwind v4)
└─ src-tauri
   ├─ src/commands/      IPC surface (thin, validated)
   ├─ src/database/      rusqlite connection, migration runner
   ├─ migrations/        numbered SQL, appended only
   ├─ capabilities/      window permissions
   └─ tauri.conf.json    app config, CSP, bundling
docs/                    product + technical documentation
```

---

## Local data

Everything is stored on this machine, in the Tauri app-data directory
(`%APPDATA%\app.seikai.companion\seikai.db` on Windows). The Dashboard's **Local runtime** card
reports the live path, schema version and journal mode.

- Your Steam API key lives in **Windows Credential Manager**, not in SQLite, not in a file, not in a
  log. Disconnecting removes it.
- Logs are written to `%APPDATA%\app.seikai.companion\logs` on a daily rolling file. They stay on
  this machine and can be opened from Settings, Diagnostics.
- No account data, library, or progress leaves the machine except to Valve's API.
- `.env.local` (used only by the developer scripts and the ignored live tests) is git-ignored and
  must never be committed or shipped.

---

## Conventions

- **Migrations are append-only.** Add `0002_*.sql` and a registry entry; never edit a migration that
  has shipped.
- **Every progress value carries provenance** (`verified`, `detected`, `manual`, `estimated`). The
  schema has no path to a progress number without a declared source.
- **Placeholders are labelled.** Unbuilt screens say "Not built yet" rather than showing fake data.
- **Steam facts come from documentation**, not memory. Record what you verified in
  `docs/STEAM_INTEGRATION.md`.

---

## Documentation

| Document | Scope |
|---|---|
| [PROJECT_BRIEF.md](docs/PROJECT_BRIEF.md) | The product brief this project is built against |
| [TECHNICAL_ARCHITECTURE.md](docs/TECHNICAL_ARCHITECTURE.md) | Layers, processes, decisions |
| [DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) | Tables, ownership, retention, cache expiry |
| [STEAM_INTEGRATION.md](docs/STEAM_INTEGRATION.md) | Verified API capabilities and limits |
| [AUTHENTICATION.md](docs/AUTHENTICATION.md) | Steam OpenID + session design |
| [TRACKING_ENGINE.md](docs/TRACKING_ENGINE.md) | Detection, adapters, provenance |
| [GAME_INTEGRATIONS.md](docs/GAME_INTEGRATIONS.md) | Per-game adapter contract |
| [UI_DESIGN_SYSTEM.md](docs/UI_DESIGN_SYSTEM.md) | Tokens, typography, motion |
| [DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) | Milestones, acceptance criteria, status |
| [CHANGELOG.md](docs/CHANGELOG.md) | What changed, and when |

Seikai is an unofficial fan project. Not affiliated with or endorsed by Valve Corporation. Steam is
a trademark of Valve Corporation.
