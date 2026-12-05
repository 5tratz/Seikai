# Seikai

A Windows-first desktop companion for Steam achievements: explore your library, understand exactly
what remains, plan completion, and track progress — **only** where a real data source supports it.

> **Status: M1 — project foundation.** The application shell, navigation, local database and build
> pipeline exist. No Steam account is linked yet and no Steam data is shown. Each milestone is
> reviewed before the next one starts; see [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md).

---

## What this is (and is not)

- **It is** an achievement companion: library browsing, achievement definitions, rarity, completion
  planning, pinned goals, sessions, history and manual counters.
- **It is not** an achievement viewer with invented progress. The Steam Web API exposes unlock
  state, definitions and global rarity, but **no per-achievement incremental counters**. Seikai
  therefore labels every progress value with its source, and shows nothing where no source exists.

Read [the architecture](docs/TECHNICAL_ARCHITECTURE.md) before touching data flow, and
[the Steam integration notes](docs/STEAM_INTEGRATION.md) before adding any API call.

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
| `pnpm dev` | Frontend only in a browser (no native calls — the UI shows "Browser preview") |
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

- No account data, library, or progress leaves the machine except to Steam itself.
- `.env.local` (API key, session secret) is git-ignored and must never be committed or shipped.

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
