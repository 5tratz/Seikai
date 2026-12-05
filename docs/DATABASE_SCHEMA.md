# Database Schema

SQLite, local to the user's machine. The authoritative definition is
[`apps/desktop/src-tauri/migrations/0001_init.sql`](../apps/desktop/src-tauri/migrations/0001_init.sql);
this document explains the intent behind it.

## Principles

1. **Local only.** Nothing in this database is uploaded. It is a cache plus a history of what the
   user did, not a copy of Valve's data.
2. **STRICT tables.** Every column has an enforced type; SQLite's default type affinity is disabled.
3. **Timestamps are unix seconds, UTC** — matching Steam's `unlocktime` and avoiding timezone bugs.
4. **Append-only history.** `progress_snapshot`, `achievement_event` and `session_event` are never
   updated in place.
5. **Provenance is structural.** A progress value can only exist alongside a `source` and
   `confidence`; inferred achievement progress additionally requires a `stat_achievement_rule` row.

## Ownership and deletion

| Group | Tables | Owner | On account delete |
|---|---|---|---|
| Identity | `account`, `auth_session` | user | cascade |
| Catalogue | `game`, `achievement_definition`, `achievement_rarity` | shared reference | **kept** |
| Player state | `owned_game`, `player_achievement`, `player_stat` | user | cascade |
| Tracking | `tracked_achievement`, `stat_achievement_rule`, `game_integration` | user / adapter | rules and pins cascade |
| Sessions | `game_session`, `session_event` | user | cascade |
| History | `progress_snapshot`, `achievement_event` | user | cascade |
| Content | `note`, `wishlist` | user | cascade |
| Operations | `api_call_log`, `cache_entry` | app | wiped |

Foreign keys are enforced (`PRAGMA foreign_keys = ON`). `game_session` deletion sets
`progress_snapshot.session_id` to `NULL` rather than deleting history, so pruning old sessions never
loses progress.

Deleting an account is a single `DELETE FROM account WHERE id = ?`; everything user-owned follows.
There is no soft-delete: "delete my data" must mean deleted.

## Tables

**Identity** — `account` holds the verified SteamID64 (17 digits, enforced by `CHECK`), persona,
avatar hash and visibility. `auth_session` records device-scoped session metadata; the token itself
lives in Windows Credential Manager, never here.

**Catalogue** — `game` is keyed by `appid` and holds metadata plus freshness timestamps.
`achievement_definition` is keyed `(appid, api_name)` and keeps `first_seen_at` / `last_seen_at` /
`is_retired` so Steam-side additions and removals do not destroy history. `achievement_rarity` is a
separate table because its 7-day lifecycle differs from definitions.

**Player state** — `player_achievement` stores `is_unlocked` and `unlocked_at`. Steam reports
`unlocktime = 0` for locked achievements; the ingest layer normalises that to `NULL`, so "locked" and
"unknown" stay distinguishable. `player_stat` stores developer-defined stats with the raw value kept
for debugging.

**Tracking** — `stat_achievement_rule` is the only bridge from a stat to achievement progress. It
declares comparator, target, transform, unit, confidence and the adapter that declared it.
`tracked_achievement` holds pins, ordering, manual counters and target notes.

**History** — `progress_snapshot` is the time series (source, confidence, session link, evidence
pointer). `achievement_event` is the unlock history. `session_event` is the per-session activity log.

## Indexes

12 indexes cover the access paths that exist today: recent games per account, achievement lookups per
game, locked/unlocked filters, partial index on unlocks for history, rarity ordering, snapshot series,
pinned ordering, sessions per game, open sessions (partial), event timeline, API-quota day, and cache
expiry. Add an index only with a query that needs it.

## Migrations

- Files live in `apps/desktop/src-tauri/migrations/`, numbered `000N_description.sql`.
- A registry entry is added to `src/database/migrations.rs` with the same version.
- Applied in one transaction per migration, on startup, tracked in `PRAGMA user_version`.
- **Forward-only**: never edit or reorder a shipped migration; the database will not re-run it.
- Destructive changes require a data-copy migration and a file backup first.
- CI runs migrations against a fresh database *and* a database seeded at the previous version.

## Retention and cache expiry

| Data | TTL / retention | Invalidation |
|---|---|---|
| Owned games, playtime | 6 h | manual refresh; resume after 24 h |
| Achievement schema | 7 d | session start; achievement-count mismatch |
| Player achievements | 10 min active session · 24 h idle | session end; manual refresh |
| Player stats | 2 min active session · 24 h idle | session end |
| Global rarity | 7 d | manual refresh |
| Game metadata / artwork | 30 d | missing artwork; manual refresh |
| `api_call_log` | 30 d | rolling delete |
| `session_event` | 180 d | rolling delete |
| `progress_snapshot` | 90 d full resolution, then one daily rollup per achievement+source | retention job (M9) |
| `achievement_event`, `game_session` | kept | user deletion only |
| `cache_entry` | per row `expires_at` | swept on start and hourly |

## Local file locations

The database lives in the Tauri app-data directory — `%APPDATA%\app.seikai.companion\seikai.db` on
Windows. WAL mode creates `seikai.db-wal` and `seikai.db-shm` beside it. All three are git-ignored;
none may be bundled into an installer.
