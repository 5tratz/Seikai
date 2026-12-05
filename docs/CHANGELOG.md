# Changelog

All notable changes are recorded here. Versions follow [SemVer](https://semver.org/); the app is
pre-1.0 until M10 completes.

## [0.0.1] - versioning reset and UI polish - 2026-12-05

**Versioning reset.** The application version is now `0.0.1` and is bumped by the owner when they
decide to release. Releases before this entry (0.1.0 through 0.8.0) are development history from the
initial build-out and are not part of the public numbering. The update check compares whatever the
running build reports against the newest published tag, so any `v0.0.2` or later will be offered.

### Added

- **A confirmation for every change.** Toggling a setting, switching theme, accent, language or
  density, saving the API key, the overlay hotkey or transparency, pinning an achievement, editing the
  backlog, exporting data and disconnecting the account now all raise a toast stating what happened.
  Failures raise an error toast with the reason.
- **"Open in Steam"** on the profile page, which opens the linked Steam profile in the default
  browser. The URL comes from the stored account record and is checked to be a Steam Community
  address before it is opened.
- **A real light theme, "Daylight"**, and lighter Midnight and Aurora palettes. The two dark themes
  were raised several steps so the app no longer reads as near-black; AMOLED stays true black on
  purpose.
- **Store page button** on a game page, beside Backlog and Refresh. The URL is built in Rust from a
  validated app id, so the webview cannot pass an arbitrary address.
- **Achievements are grouped.** The list now reads as two sections, Locked and Unlocked, each with a
  count, instead of one mixed column. Filters still apply inside the groups, and a group disappears
  when nothing matches it. Covered by unit tests.
- **Outcome notifications for the update check.** Pressing "Check for updates" now raises a toast
  that states the result: up to date with the running version, a newer release available, no published
  release yet, or GitHub unreachable. Toasts are transient, dismissible and queue bottom right.
- **Overlay options.** Transparency from 25 to 95 percent, a configurable global hotkey to show and
  hide it (default `Ctrl+Shift+O`), and a redesigned panel that shows up to six pinned achievements
  in one column with their progress. The window is larger so six rows fit without scrolling.
- **Aurora is the default theme** for new installations; an existing choice is preserved.
- **Appearance settings**: three themes (Midnight, Aurora, AMOLED true-black), six accent colours,
  comfortable or compact density, and toggles for glass surfaces, background artwork and reduced
  motion. Preferences persist and are applied before first paint to avoid a flash.
- **Crash and error logging**, which was previously missing. Logs are written to
  `%APPDATA%\app.seikai.companion\logs` on a daily rolling file: native errors, a panic hook that
  records the message, location and a forced backtrace, frontend errors, unhandled promise
  rejections, and render failures caught by an error boundary. Settings gains a Diagnostics section
  that shows the log directory, opens it in Explorer and links to the issue tracker.
- **One logo everywhere.** The `.exe`, installer, taskbar and tray icon are now generated from the
  same geometry as the in-app `LogoMark`, so the window and the executable no longer disagree.
- **Statistics rebuilt around activity.** A range switcher (this week, 30 days, this year, all time),
  four KPI tiles (playtime, games played, achievements unlocked, perfect games), a play-activity area
  chart, a streak panel (current and longest run of consecutive days), mastery tiers from Bronze to
  Diamond, and a 13-week activity heatmap with intensity levels. Everything is derived from sessions
  Seikai recorded and lists it has read, and the screen says so rather than implying pre-install
  history.
- **Collapsible sidebar** with a circular chevron handle on its edge, persisted between launches.
  Collapsed, it shows icons only with tooltips.
- **Settings section navigator.** A vertical list on the left highlights the section in view and
  scrolls to it when clicked.
- **GitHub Actions CI**: type-check, frontend tests, frontend build, rustfmt, clippy with warnings as
  errors, and Rust tests on `windows-latest`.
- **Localization layer.** Typed dictionaries (`src/i18n/locales/en.ts`), a `useT()` hook and a
  persisted language preference with a selector in Settings. English is the only language for now;
  adding another is one file plus a registry entry, and a missing key is a compile error rather than
  a runtime blank. Shell strings (navigation, header, update banner, language section) are already
  translated through it; screen copy migrates the same way.
- **Local clock in the header**, updating every 15 seconds and formatted with the system locale, with
  the full date on hover.
- **Modern status capsule** in the header: soft gradient fill, a glowing state dot, and it becomes a
  button that opens Settings. While a game is tracked it shows the game name with a pulsing dot.
- **A real select control.** Native `<select>` popups are drawn by Windows and cannot be themed, so
  the library's sort menu and the tracking interval menu now use a styled listbox with keyboard
  support (arrows, Enter, Escape), a check mark on the current option and a soft shadow.
- **Reduced motion support**: when the OS asks for reduced motion, transitions and animations become
  instant.

### Changed

- **Game page header reads better.** Playtime is shown with a thousands separator and sits in
  metadata pills with the last-played date and app id, instead of one dotted line of raw text.
- **Wishlist is now Backlog.** The screen, navigation entry and game-page button were renamed to
  describe what it does: games you mean to finish. The database table keeps its original name, so no
  migration is needed.
- **Overlay shows the objective, not just the name.** Each row now carries the achievement
  description, and shows three achievements because that is the readable maximum at this size. The
  window shrank to 330x236.
- **History merges repeated sessions.** Playing one game three times in a day is a single entry with
  the total time and "across 3 sessions", instead of three identical rows.
- **Statistics no longer jumps when the range changes.** The previous range stays on screen until the
  new one arrives, and the chart area has a fixed height.
- **The repository owner is named in one place.** The frontend reads it from `src/config/project.ts`
  and the backend builds its URL allow-list from the existing constant, so no user name is scattered
  through the UI. The "validated against" line in Settings comes from the linked account, not from
  configuration, and updates if a different profile is linked.
- **Game artwork fits its box.** The game page now uses Steam's wide `library_hero.jpg` with a
  matching aspect ratio and falls back to `header.jpg`, and wishlist cards use a fixed 460:215 box,
  so neither is stretched or cropped oddly.
- **Activity heatmap is a clean rectangle**: 182 days divided into 26 equal columns with no ragged
  calendar edge, and its card no longer changes height when the range changes.
- **Connection pill redesigned** in the header: a soft two-line capsule with a slowly breathing
  indicator that is green and labelled Connected while the database answers, red and Offline when it
  does not, and neutral while first connecting. It still opens Settings.
- **Activity heatmap fills its card.** The grid now spans the full width with square cells and covers
  six months, labelled as such instead of "last 91 days".
- **Window opens at 1385x940.**
- **Mock and placeholder content removed.** The unused `PlannedNotice` component and the "Demo data"
  provenance variant are gone, and the "Still to come" settings section was deleted at the owner's
  request - the app no longer advertises unfinished work inside the interface.
- **Icons actually reach the binaries.** `build.rs` now declares the icon directory as a rebuild
  input, so changing branding re-embeds the resource instead of leaving a stale icon in the
  executable. The NSIS installer also gets the app icon via `installerIcon`.
- **Settings layout fixed.** The page header now lives inside the content column, so the section list
  starts level with the first card and no longer jumps when it becomes sticky. Appearance is the
  first section.
- **Local runtime diagnostics moved from the Dashboard to Settings**, under the app settings it
  belongs to. The Dashboard is now purely about your games.
- **Dashboard layout**: Recently played and Recent unlocks sit side by side in two equal columns.
- The library refresh overlay is a proper dialog (`role="dialog"`, `aria-modal`) rather than a status
  region, so assistive technology announces it correctly.

### Fixed

- **The overlay shows the running game's pins**, not every pinned achievement across the library.
  With no session it falls back to the full list.
- **Command wiring is enforced by a test.** A new frontend test reads every source file and every
  `invoke("name")`, then requires a matching entry in the Rust handler list, so a renamed command can
  no longer fail only at runtime. All 48 commands, the tracking events and the i18n keys were audited
  manually as well.
- **Themes no longer carry a permanent violet wash.** The ambient gradient behind the content was
  tinted by the accent colour, so every theme looked faintly purple. Each theme now defines its own
  glow (cool blue for Aurora, none for AMOLED), independent of accent.
- **The library count and "tracking since" read as proper stats.** Both were bare grey text; they are
  now compact cards with an icon, a large figure and a label, and the date is formatted rather than
  raw ISO.
- **Statistics days now use the local calendar.** Session rows are bucketed by SQLite's `localtime`,
  but the chart and heatmap were generating day keys in UTC, which shifted a day for anyone east or
  west of UTC. Both now use local dates.
- **The heatmap no longer empties with a short range.** It was fed by the range-filtered query, so
  selecting "This week" blanked eleven twelfths of a six-month grid. It now loads its own six months.
- **Playtime above 100 hours is readable**: `2,327 h` instead of `2327.0 h`, in both the Rust history
  formatter and the interface.
- **A bad overlay hotkey no longer disables the good one.** The new combination is parsed before the
  old registration is removed.
- **Settings reflects hotkey changes made while it is open**, via the overlay event.

### Fixed

- **Achievement icons no longer blank for many games.** Steam's schema returns a bare hash for most
  titles but a complete `https://` URL for some (Arma 3 among them). The URL builder wrapped the
  absolute URL as if it were a hash, producing a 404 and an empty tile. Absolute URLs now pass through.
- **Achievements import automatically when a game starts.** The tracker now checks the cached list on
  session start: missing lists are imported, and lists older than a week are refreshed, so newly added
  or retired achievements appear without pressing anything. The game page refreshes itself when that
  background sync finishes.
- **Rarity is readable at a glance.** Achievement icons carry a rarity-coloured border - gold for ultra
  rare, violet for very rare, blue for rare, green for uncommon - with a slow glow on the top tiers.
- **Rarity now reads as a sentence**: `0.8%` with "of players have this achievement" underneath.
- **Unlock time includes the time of day**, in Steam's shape: "Unlocked Nov 27, 2026, 3:33 AM".
- **The "Steam verified" badge is gone from earned achievements**; the unlock timestamp says it.
- **Group headings read "Locked Achievements" and "Earned Achievements".**
- **Playtime is exact on the game page**: "Playtime: 105.6 hours" instead of "106 h".
- **The game page shows the latest achievement** - icon, name and unlock time - in its own card.
- **Steam Hunters and SteamDB buttons** sit beside Store page and Backlog, opening
  `steamhunters.com/apps/<id>/achievements` and `steamdb.info/app/<id>/stats/`. Both addresses are
  built in Rust from a validated app id.
- **The installed shortcut explains itself.** An NSIS hook recreates the shortcut with the comment
  "Achievement Companion by 5tratz", so Explorer's tooltip reads Seikai, then that line, then the
  target.

### Fixed

- **Notifications are back at the bottom right.** The back-to-top arrow moved to the middle of the
  right edge instead, so the two no longer compete for the corner.
- **Missing achievement icons look intentional.** Steam's CDN genuinely has no file for some assets -
  one Euro Truck Simulator 2 example, `bus_job_satisfaction`, returns 404 from every Steam host,
  including the URL its own community page uses. Those tiles now show a trophy glyph instead of an
  empty box, and `http://` icon URLs are upgraded to `https://` so the webview will load them.
- **Achievement name repair for delisted games.** Steam reports delisted titles as
  "ValveTestApp<id>" or omits the name entirely. Those rows are now repaired from the store API, both
  after a library refresh and in the background at startup. A sync also no longer overwrites a good
  name with a blank one, which is what made names vanish until the next refresh.
- **Refreshing achievements now confirms itself.** A toast reports "Achievements refreshed" with the
  unlocked count and how many were new; a private profile produces a warning instead of an error, and
  a failure explains why. The automatic import that follows a game launch also raises a toast.
- **The four game-page stats sit in one row**, left to right: Completion, Achievements, Last synced,
  Latest achievement. The latest-achievement card was above the row before.
- **Game actions are icons.** Store page keeps its label; Steam Hunters, SteamDB, Add to backlog and
  Refresh achievements are square icon buttons with tooltips and accessible labels.
- **Achievement rows are tidier.** Bigger icons (48px), and the right side is now a fixed-width
  column: percentage and a rarity pill on one line, then "of players have this achievement", then the
  unlock time - instead of four loose right-aligned lines.
- **Midnight is the default theme again** at the owner's request; an existing choice is preserved.
- **The header clock was removed** at the owner's request, and the sidebar now shows the version in
  small type under the tagline.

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
