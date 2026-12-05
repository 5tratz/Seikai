# Changelog

All notable changes are recorded here. Versions follow [SemVer](https://semver.org/); the app is
pre-1.0 until M10 completes.

## [0.0.2] - achievement experience and correctness - 2026-12-06

### Added

- **Latest achievement card.** The game page row now reads Completion, Achievements, Last synced and
  Latest achievement, left to right, with the newest unlock shown as icon, name and time.
- **Steam Hunters and SteamDB buttons** on the game page, opening
  `steamhunters.com/apps/<id>/achievements` and `steamdb.info/app/<id>/stats/`. Both addresses are
  built in Rust from a validated app id, so the webview cannot pass an arbitrary URL.
- **Rarity borders** on achievement icons: gold for ultra rare, violet for very rare, blue for rare,
  green for uncommon, with a slow glow on the top tiers.
- **Rarity as a sentence.** Each row reads `0.8%` with "of players have this achievement" beneath it,
  plus a coloured rarity pill.
- **Steam-style unlock timestamps**: "Unlocked Nov 27, 2026, 3:33 AM" instead of a bare date.
- **Automatic achievement import when a game starts.** A game opened for the first time is imported in
  the background; lists older than a week are refreshed so newly added or retired achievements appear.
  The open page updates itself when that finishes.
- **Refresh notifications.** Manual and automatic refreshes raise a toast with the unlocked count and
  how many were new; a private profile produces a warning, a failure explains why.
- **Delisted games are repaired.** Steam reports them as "ValveTestApp<id>" or omits the name; those
  rows are resolved from the store API after a library refresh and in the background at startup.
- **Tooltips everywhere.** Every game action, and pin/unpin, has a tooltip and an accessible label.
- **Faster, animated notifications.** 4.2 seconds on screen, a spring-in and a slide-out, capped at
  four on screen.

### Changed

- **Game actions are icons.** Store page keeps its label; Steam Hunters, SteamDB, Add to backlog and
  Refresh achievements are square buttons with tooltips.
- **Achievement rows are tidier.** 48px icons and a fixed-width right column: percentage and rarity
  pill on one line, then the sentence, then the unlock time.
- **Headings read "Locked Achievements" and "Earned Achievements".**
- **Exact playtime everywhere**: "105.6 hours" instead of "106 h" or "2327 h", on the game page,
  library cards, dashboard and statistics.
- **Midnight is the default theme**; the header clock was removed and the sidebar shows the version.

### Fixed

- **Achievement icons blank for many games.** Steam's schema returns a full `https://` URL for some
  titles and a bare hash for others; the full URL was being wrapped as a hash, producing a 404.
  Absolute URLs now pass through, `http://` is upgraded to `https://`, and the alternate icon variant
  is tried before the tile gives up. Icons Steam has genuinely deleted now show a trophy glyph instead
  of an empty square.
- **Game names disappearing after a library refresh.** An empty or placeholder name from Steam no
  longer overwrites a stored one.
- **Statistics used UTC day keys** while sessions are bucketed by local date; both now use the local
  calendar.
- **The heatmap emptied on short ranges** because it was fed by the range-filtered query; it now loads
  its own six months.
- **The overlay showed pins from every game** rather than the running one.
- **A bad overlay hotkey unregistered the working one** before validating the new one.
- **Command wiring is enforced by a test**: every `invoke("name")` must have a Rust handler.
- **CI failed on a duplicate pnpm version**; the workflow now reads it from `packageManager`.

### Removed

- The back-to-top button, after testing showed it competed with notifications.
- The "Steam verified" badge on earned achievements; the unlock timestamp carries that information.

## [0.0.1] - first public release - 2026-12-05

First published build. Versioning restarts at `0.0.1`; the earlier 0.1.0 through 0.8.0 entries below
are development history from the initial build-out.

### Highlights

- Steam library, achievement definitions, unlock state and global rarity, read with your own Web API
  key and cached locally.
- Live tracking: detects the running game, records sessions, refreshes unlock state and can notify on
  unlocks.
- Hunting list with manual counters and notes for objectives Steam cannot read.
- Statistics from recorded sessions: playtime, completion, rare unlocks, activity heatmap and streaks.
- Compact, click-through overlay with configurable opacity and a global hotkey.
- Appearance system: Midnight, Aurora, AMOLED and Daylight themes, six accents, density and motion.
- Every change raises a notification; update checks report their outcome.
- Crash and error logging to a daily file, with a Diagnostics section in Settings.
- Local-first by design: the API key lives in Windows Credential Manager, never in the database, logs
  or installer.
- Installer and portable executable, MIT licensed, with CI covering type-check, tests, rustfmt and
  clippy on Windows.

## [0.8.0] - header redesign, data export - 2026-12-05

### Changed

- **Header redesigned.** The duplicated SEIKAI lockup is gone: branding lives only in the sidebar,
  and the header now shows the current section with its navigation icon, a pill-shaped global search,
  a context pill and window controls. The pill reports the running game when tracking, otherwise the
  local database state.
- Maximise button switches to a restore glyph while the window is maximised, driven by window resize
  events rather than guesswork.
- Window controls lost their boxes in favour of flat hover targets with a red close state, matching
  the rest of the app.

### Added

- **Export my data** in Settings: writes a pretty-printed JSON snapshot to
  `Documents\Seikai\seikai-export-<date>.json` containing the library, playtime, achievement state,
  rarity, pinned goals, wishlist and session history. "Show file" reveals it in Explorer.

## [0.7.0] - built-in header, robust artwork, library scale - 2026-12-05

### Added

- **Built-in title bar.** The window is now undecorated and the app draws its own header: logo,
  current section, a global library search (Ctrl+K), a local-database status chip and
  minimise/maximise/close controls. Dragging the header moves the window, double-clicking it
  maximises it.
- **Global search** from the header jumps to the library with the query in the URL, so a search is
  shareable and survives navigation.
- **Paged library rendering.** Cards render 120 at a time with a "Show more" control, and each card
  uses `content-visibility: auto`, so a 1000+ game library stays smooth.
- **Refresh overlay** that explains what is happening: one Steam request for the whole library, no
  per-game checks, then everything is local.

### Fixed

- **Intermittent broken achievement icons and avatars.** The CSP allowed a fixed list of Steam CDN
  hosts, but Valve serves art from several rotating hostnames. The policy now allows
  `https://*.steamstatic.com`, `https://*.akamaihd.net` and `https://*.steampowered.com`.
- **Broken images degrade gracefully.** A new `SafeImage` component replaces a failed load with a
  neutral tile instead of the browser's broken-image glyph, so a 404 never looks like a crash.

### Changed

- The "Not affiliated with Valve" line was removed from the sidebar at the owner's request. The
  disclaimer remains in the documentation only.
- House style: em dashes and en dashes are replaced with hyphens throughout the UI, docs and code
  comments.

## [0.6.0] - tray, autostart, update reminders - 2026-12-05

### Added

- **Startup update check** against `https://api.github.com/repos/5tratz/Seikai/releases/latest`.
  A newer tag shows a dismissible banner with the release name, a one-line note and a button that
  opens the release page in the default browser. It downloads and installs nothing, so no signing key
  is involved and the user stays in control.
- **Dismissal memory**: dismissing a version stores it in `app_setting`, so the same release is not
  advertised on every launch. The next version appears again.
- **Version comparison** independent of the Tauri updater: dotted numeric segments padded to equal
  width, pre-release suffixes ignored, with tests covering `0.5.0 → 0.6.0`, `0.5.9 → 0.10.0`,
  `1.0.0 → 1.0.0.1` and same-version cases.
- **Graceful failure**: no repository, no release, or no network all produce a plain status message,
  never an error dialog.
- **System tray icon** with *Open Seikai* and *Quit*; left-clicking the icon restores the window.
- **Start with Windows** toggle backed by the autostart plugin, with the real OS state read back.
- **Manual "Check for updates"** in Settings, next to the current version.
- **Retention job on startup**: `api_call_log` older than 30 days, session events older than 180 days
  and non-manual progress snapshots older than 90 days are pruned. Manual values are never deleted.

### Security

- The only browser URLs the app will open are `https://github.com/5tratz/…`; anything else is
  rejected by the command before it reaches the opener plugin.

### Notes

- The `5tratz/Seikai` repository does not exist yet. Until it is created and a release is published,
  the check reports "no published release was found" - which is the intended, non-alarming behaviour.
  `docs/RELEASE.md` documents exactly what to publish.

## [0.5.0] - first game adapter (Stardew Valley) - 2026-12-05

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
  `%APPDATA%\StardewValley\Saves`, parse-only and offline. Nine declared rules - four money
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

## [0.4.0] - compact overlay - 2026-12-05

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

## [0.3.0] - live tracking, hunting, statistics - 2026-12-05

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

## [0.2.0] - real Steam data - 2026-12-05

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

## [0.1.0] - M1 project foundation - 2026-12-05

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
