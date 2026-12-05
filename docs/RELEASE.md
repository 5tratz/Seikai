# Building and Distributing Seikai

## What a build produces

| Artifact | Path | Use |
|---|---|---|
| Installer (per-user, no admin) | `apps/desktop/src-tauri/target/release/bundle/nsis/Seikai_<version>_x64-setup.exe` | Give this to people |
| Portable executable | `apps/desktop/src-tauri/target/release/seikai.exe` | Run in place; needs WebView2 already installed |

The installer is NSIS with `installMode: currentUser`, so it installs under `%LOCALAPPDATA%` without an
elevation prompt. It checks for Microsoft Edge WebView2 and downloads the bootstrapper if the runtime is
missing (preinstalled on Windows 10 1803+ and Windows 11).

## Build steps

```powershell
pnpm install
pnpm tauri build          # runs `tsc --noEmit && vite build`, then cargo --release
```

First release build compiles the whole Rust dependency tree with LTO (`codegen-units = 1`,
`opt-level = "s"`), so expect several minutes. Later builds are incremental.

The Tauri CLI downloads the NSIS bundler on first use, so that first run needs internet.

### Versioning

Bump all three together before a release:

- `package.json` (root)
- `apps/desktop/package.json`
- `apps/desktop/src-tauri/tauri.conf.json` (`version`)
- `apps/desktop/src-tauri/Cargo.toml` (`version`)

`CHANGELOG.md` gets an entry in the same commit.

## Verifying a build

```powershell
# 1. The bundle exists and has a plausible size
Get-ChildItem apps\desktop\src-tauri\target\release\bundle\nsis

# 2. Smoke test the binary (creates the database, then kills it)
.\scripts\smoke-desktop.ps1 -ExePath apps\desktop\src-tauri\target\release\seikai.exe
```

`scripts/smoke-desktop.ps1` writes a screenshot to `.artifacts/`. It must run in a normal interactive
session — Chromium/WebView2 cannot start inside heavily sandboxed shells.

## Signing (required before public sharing)

An unsigned installer triggers SmartScreen ("Windows protected your PC") and browser download warnings.
That is expected, not a bug. For wide distribution:

1. Obtain a code-signing certificate (OV or EV; EV clears SmartScreen reputation immediately).
2. Sign `seikai.exe` and the setup executable with `signtool`, or let Tauri sign via
   `bundle.windows.signCommand` / certificate settings.
3. Publish SHA-256 checksums next to each download.

Do not ask users to bypass SmartScreen in documentation; sign instead.

## Publishing

- Distribute via **GitHub Releases**: installer + checksums + release notes from `CHANGELOG.md`.
- Tell users the minimum: Windows 10 1803+ / Windows 11, and that Seikai is local-only (no account is
  created, nothing is uploaded).
- Include the Valve disclaimer: Seikai is an unofficial fan project, not affiliated with Valve.

## What the build contains

- No API keys, no session secrets, no telemetry, no analytics. The Steam Web API key lives in the
  backend, never in the client.
- Prompts for nothing at install time beyond the install location.
- Creates its database on first launch at `%APPDATA%\app.seikai.companion\seikai.db`.

## Status

0.4.0 is a working companion for **discovery, tracking and completion review**: connect with your own
Steam Web API key, browse your library, open achievement lists with rarity and unlock state, watch the
running game with live session tracking, unlock notifications and a compact overlay, pin goals with
manual counters, and review statistics, history and a wishlist.

Still ahead: a per-game progress adapter (M6), tray/autostart (M8), and signing plus updates (M10).
Worth sharing with friends now.
