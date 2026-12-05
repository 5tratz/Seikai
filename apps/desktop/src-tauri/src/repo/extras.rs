//! Settings, sessions, hunting, statistics, history and wishlist.
//!
//! Split from the core repository to keep individual files readable; the public
//! surface is re-exported from `repo`.

use rusqlite::{OptionalExtension, Row, params};
use serde::Serialize;

use crate::database::Database;
use crate::error::AppError;
use crate::repo::{icon_url, now_unix};

// --- settings ---------------------------------------------------------------

pub fn setting_get(db: &Database, key: &str) -> Result<Option<String>, AppError> {
    db.read(|conn| {
        conn.query_row(
            "SELECT value FROM app_setting WHERE key = ?1",
            params![key],
            |row| row.get::<_, String>(0),
        )
        .optional()
    })
}

pub fn setting_set(db: &Database, key: &str, value: &str) -> Result<(), AppError> {
    db.write(|conn| {
        conn.execute(
            "INSERT INTO app_setting (key, value, updated_at) VALUES (?1, ?2, ?3)
             ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
            params![key, value, now_unix()],
        )?;
        Ok(())
    })
}

pub fn setting_bool(db: &Database, key: &str, fallback: bool) -> Result<bool, AppError> {
    Ok(match setting_get(db, key)?.as_deref() {
        Some("1") | Some("true") => true,
        Some("0") | Some("false") => false,
        Some(other) => other.parse().unwrap_or(fallback),
        None => fallback,
    })
}

pub fn setting_i64(db: &Database, key: &str, fallback: i64) -> Result<i64, AppError> {
    Ok(setting_get(db, key)?
        .and_then(|value| value.parse().ok())
        .unwrap_or(fallback))
}

// --- sessions ---------------------------------------------------------------

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionRecord {
    pub id: i64,
    pub appid: i64,
    pub game_name: String,
    pub started_at: i64,
    pub ended_at: Option<i64>,
    pub duration_sec: Option<i64>,
    pub detection_source: String,
}

fn session_from_row(row: &Row<'_>) -> rusqlite::Result<SessionRecord> {
    Ok(SessionRecord {
        id: row.get("id")?,
        appid: row.get("appid")?,
        game_name: row.get("game_name")?,
        started_at: row.get("started_at")?,
        ended_at: row.get("ended_at")?,
        duration_sec: row.get("duration_sec")?,
        detection_source: row.get("detection_source")?,
    })
}

/// Opens a session, creating a placeholder `game` row when the running game is
/// not in the cached library (for example a family-shared title).
pub fn open_session(
    db: &Database,
    account_id: i64,
    appid: i64,
    detection_source: &str,
) -> Result<i64, AppError> {
    let now = now_unix();
    db.write(|conn| {
        let tx = conn.transaction()?;
        tx.execute(
            "INSERT OR IGNORE INTO game (appid, name) VALUES (?1, 'App ' || ?1)",
            params![appid],
        )?;
        tx.execute(
            "INSERT INTO game_session (account_id, appid, started_at, detection_source)
             VALUES (?1, ?2, ?3, ?4)",
            params![account_id, appid, now, detection_source],
        )?;
        let id = tx.last_insert_rowid();
        tx.execute(
            "INSERT INTO session_event (session_id, kind, payload, occurred_at)
             VALUES (?1, 'started', NULL, ?2)",
            params![id, now],
        )?;
        tx.commit()?;
        Ok(id)
    })
}

pub fn close_session(
    db: &Database,
    session_id: i64,
    appid: i64,
    reason: &str,
) -> Result<(), AppError> {
    let now = now_unix();
    db.write(|conn| {
        let tx = conn.transaction()?;
        tx.execute(
            "UPDATE game_session SET ended_at = ?2, duration_sec = ?2 - started_at, close_reason = ?3
             WHERE id = ?1 AND ended_at IS NULL",
            params![session_id, now, reason],
        )?;
        tx.execute(
            "INSERT INTO session_event (session_id, kind, payload, occurred_at)
             VALUES (?1, 'ended', ?2, ?3)",
            params![session_id, reason, now],
        )?;
        let _ = appid;
        tx.commit()?;
        Ok(())
    })
}

/// Closes sessions left open by a crash or a forced quit.
pub fn close_orphan_sessions(db: &Database, reason: &str) -> Result<usize, AppError> {
    let now = now_unix();
    db.write(|conn| {
        let closed = conn.execute(
            "UPDATE game_session
             SET ended_at = ?1, duration_sec = ?1 - started_at, close_reason = ?2
             WHERE ended_at IS NULL",
            params![now, reason],
        )?;
        Ok(closed)
    })
}

pub fn recent_sessions(
    db: &Database,
    account_id: i64,
    limit: i64,
) -> Result<Vec<SessionRecord>, AppError> {
    db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT s.id, s.appid, g.name AS game_name, s.started_at, s.ended_at, s.duration_sec,
                    s.detection_source
             FROM game_session s
             JOIN game g ON g.appid = s.appid
             WHERE s.account_id = ?1
             ORDER BY s.started_at DESC
             LIMIT ?2",
        )?;
        let rows = statement.query_map(params![account_id, limit], session_from_row)?;
        rows.collect()
    })
}

pub fn session_minutes_today(db: &Database, account_id: i64) -> Result<i64, AppError> {
    db.read(|conn| {
        conn.query_row(
            "SELECT COALESCE(SUM(COALESCE(duration_sec, 0)) / 60, 0)
             FROM game_session
             WHERE account_id = ?1 AND ended_at IS NOT NULL
               AND started_at >= unixepoch('now', 'start of day')",
            params![account_id],
            |row| row.get(0),
        )
    })
}

/// The session that is currently open, if any.
pub fn open_session_record(
    db: &Database,
    account_id: i64,
) -> Result<Option<SessionRecord>, AppError> {
    db.read(|conn| {
        conn.query_row(
            "SELECT s.id, s.appid, g.name AS game_name, s.started_at, s.ended_at, s.duration_sec,
                    s.detection_source
             FROM game_session s
             JOIN game g ON g.appid = s.appid
             WHERE s.account_id = ?1 AND s.ended_at IS NULL
             ORDER BY s.started_at DESC
             LIMIT 1",
            params![account_id],
            session_from_row,
        )
        .optional()
    })
}

pub fn game_name(db: &Database, appid: i64) -> Option<String> {
    db.read(|conn| {
        conn.query_row(
            "SELECT name FROM game WHERE appid = ?1",
            params![appid],
            |row| row.get::<_, String>(0),
        )
        .optional()
    })
    .ok()
    .flatten()
}

/// Display names for a set of achievement API names, in any order.
pub fn achievement_names(
    db: &Database,
    appid: i64,
    api_names: &[String],
) -> Result<Vec<String>, AppError> {
    if api_names.is_empty() {
        return Ok(Vec::new());
    }

    let payload = serde_json::to_string(api_names).unwrap_or_else(|_| "[]".to_string());

    db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT COALESCE(NULLIF(display_name, ''), api_name) AS label
             FROM achievement_definition
             WHERE appid = ?1 AND api_name IN (SELECT value FROM json_each(?2))",
        )?;
        let rows = statement.query_map(params![appid, payload], |row| row.get::<_, String>(0))?;
        rows.collect()
    })
}

// --- hunting ----------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PinnedAchievement {
    pub appid: i64,
    pub app_name: String,
    pub api_name: String,
    pub display_name: String,
    pub description: String,
    pub icon_url: Option<String>,
    pub icon_gray_url: Option<String>,
    pub is_hidden: bool,
    pub is_unlocked: bool,
    pub unlocked_at: Option<i64>,
    pub global_percent: Option<f64>,
    pub manual_current: Option<f64>,
    pub manual_target: Option<f64>,
    pub manual_unit: Option<String>,
    pub target_note: Option<String>,
    pub sort_order: i64,
}

pub fn pin_achievement(
    db: &Database,
    account_id: i64,
    appid: i64,
    api_name: &str,
) -> Result<(), AppError> {
    let now = now_unix();
    db.write(|conn| {
        let next: i64 = conn
            .query_row(
                "SELECT COALESCE(MAX(sort_order), 0) + 1 FROM tracked_achievement WHERE account_id = ?1",
                params![account_id],
                |row| row.get(0),
            )
            .unwrap_or(1);

        conn.execute(
            "INSERT INTO tracked_achievement (account_id, appid, api_name, is_pinned, sort_order, status, created_at, updated_at)
             VALUES (?1, ?2, ?3, 1, ?4, 'active', ?5, ?5)
             ON CONFLICT (account_id, appid, api_name) DO UPDATE SET
                is_pinned = 1,
                status = 'active',
                updated_at = excluded.updated_at",
            params![account_id, appid, api_name, next, now],
        )?;
        Ok(())
    })
}

pub fn unpin_achievement(
    db: &Database,
    account_id: i64,
    appid: i64,
    api_name: &str,
) -> Result<(), AppError> {
    db.write(|conn| {
        conn.execute(
            "DELETE FROM tracked_achievement WHERE account_id = ?1 AND appid = ?2 AND api_name = ?3",
            params![account_id, appid, api_name],
        )?;
        Ok(())
    })
}

pub fn is_pinned(
    db: &Database,
    account_id: i64,
    appid: i64,
    api_name: &str,
) -> Result<bool, AppError> {
    db.read(|conn| {
        conn.query_row(
            "SELECT 1 FROM tracked_achievement
             WHERE account_id = ?1 AND appid = ?2 AND api_name = ?3 AND is_pinned = 1",
            params![account_id, appid, api_name],
            |_| Ok(()),
        )
        .optional()
        .map(|value| value.is_some())
    })
}

pub fn list_pinned(db: &Database, account_id: i64) -> Result<Vec<PinnedAchievement>, AppError> {
    db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT t.appid, COALESCE(g.name, 'App ' || t.appid) AS app_name, t.api_name,
                    COALESCE(ad.display_name, t.api_name) AS display_name,
                    COALESCE(ad.description, '') AS description,
                    ad.icon_url, ad.icon_gray_url,
                    COALESCE(ad.is_hidden, 0) AS is_hidden,
                    COALESCE(pa.is_unlocked, 0) AS is_unlocked,
                    pa.unlocked_at,
                    ar.percent AS global_percent,
                    t.manual_current, t.manual_target, t.manual_unit, t.target_note, t.sort_order
             FROM tracked_achievement t
             LEFT JOIN game g ON g.appid = t.appid
             LEFT JOIN achievement_definition ad
                    ON ad.appid = t.appid AND ad.api_name = t.api_name
             LEFT JOIN player_achievement pa
                    ON pa.appid = t.appid AND pa.api_name = t.api_name AND pa.account_id = t.account_id
             LEFT JOIN achievement_rarity ar
                    ON ar.appid = t.appid AND ar.api_name = t.api_name
             WHERE t.account_id = ?1 AND t.is_pinned = 1
             ORDER BY t.sort_order ASC",
        )?;
        let rows = statement.query_map(params![account_id], |row| {
            Ok(PinnedAchievement {
                appid: row.get("appid")?,
                app_name: row.get("app_name")?,
                api_name: row.get("api_name")?,
                display_name: row.get("display_name")?,
                description: row.get("description")?,
                icon_url: row.get("icon_url")?,
                icon_gray_url: row.get("icon_gray_url")?,
                is_hidden: row.get::<_, i64>("is_hidden")? != 0,
                is_unlocked: row.get::<_, i64>("is_unlocked")? != 0,
                unlocked_at: row.get("unlocked_at")?,
                global_percent: row.get("global_percent")?,
                manual_current: row.get("manual_current")?,
                manual_target: row.get("manual_target")?,
                manual_unit: row.get("manual_unit")?,
                target_note: row.get("target_note")?,
                sort_order: row.get("sort_order")?,
            })
        })?;
        rows.collect()
    })
}

pub fn set_manual_counter(
    db: &Database,
    account_id: i64,
    appid: i64,
    api_name: &str,
    current: Option<f64>,
    target: Option<f64>,
    unit: Option<&str>,
) -> Result<(), AppError> {
    let now = now_unix();
    db.write(|conn| {
        conn.execute(
            "UPDATE tracked_achievement
             SET manual_current = ?4, manual_target = ?5, manual_unit = ?6, updated_at = ?7
             WHERE account_id = ?1 AND appid = ?2 AND api_name = ?3",
            params![account_id, appid, api_name, current, target, unit, now],
        )?;
        Ok(())
    })
}

pub fn set_target_note(
    db: &Database,
    account_id: i64,
    appid: i64,
    api_name: &str,
    note: Option<&str>,
) -> Result<(), AppError> {
    let now = now_unix();
    db.write(|conn| {
        conn.execute(
            "UPDATE tracked_achievement SET target_note = ?4, updated_at = ?5
             WHERE account_id = ?1 AND appid = ?2 AND api_name = ?3",
            params![account_id, appid, api_name, note, now],
        )?;
        Ok(())
    })
}

// --- wishlist ---------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WishlistItem {
    pub appid: i64,
    pub name: String,
    pub icon_url: Option<String>,
    pub header_url: String,
    pub added_at: i64,
    pub note: Option<String>,
    pub is_owned: bool,
}

pub fn wishlist_add(
    db: &Database,
    account_id: i64,
    appid: i64,
    note: Option<&str>,
) -> Result<(), AppError> {
    db.write(|conn| {
        let tx = conn.transaction()?;
        tx.execute(
            "INSERT OR IGNORE INTO game (appid, name) VALUES (?1, 'App ' || ?1)",
            params![appid],
        )?;
        tx.execute(
            "INSERT INTO wishlist (account_id, appid, added_at, note) VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT (account_id, appid) DO UPDATE SET note = excluded.note",
            params![account_id, appid, now_unix(), note],
        )?;
        tx.commit()?;
        Ok(())
    })
}

pub fn wishlist_remove(db: &Database, account_id: i64, appid: i64) -> Result<(), AppError> {
    db.write(|conn| {
        conn.execute(
            "DELETE FROM wishlist WHERE account_id = ?1 AND appid = ?2",
            params![account_id, appid],
        )?;
        Ok(())
    })
}

pub fn wishlist_list(db: &Database, account_id: i64) -> Result<Vec<WishlistItem>, AppError> {
    db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT w.appid, g.name, g.icon_hash, w.added_at, w.note,
                    EXISTS (SELECT 1 FROM owned_game o WHERE o.account_id = w.account_id AND o.appid = w.appid) AS is_owned
             FROM wishlist w
             JOIN game g ON g.appid = w.appid
             WHERE w.account_id = ?1
             ORDER BY w.added_at DESC",
        )?;
        let rows = statement.query_map(params![account_id], |row| {
            let appid: i64 = row.get("appid")?;
            let icon_hash: Option<String> = row.get("icon_hash")?;
            Ok(WishlistItem {
                appid,
                name: row.get("name")?,
                icon_url: icon_url(appid, icon_hash.as_deref()),
                header_url: crate::repo::header_url(appid),
                added_at: row.get("added_at")?,
                note: row.get("note")?,
                is_owned: row.get::<_, i64>("is_owned")? != 0,
            })
        })?;
        rows.collect()
    })
}

// --- statistics -------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Bucket {
    pub label: String,
    pub count: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RarestUnlock {
    pub appid: i64,
    pub app_name: String,
    pub api_name: String,
    pub display_name: String,
    pub icon_url: Option<String>,
    pub global_percent: f64,
    pub unlocked_at: Option<i64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaytimeEntry {
    pub appid: i64,
    pub name: String,
    pub icon_url: Option<String>,
    pub minutes: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WeekPoint {
    /// Unix seconds at the start of the week; the UI formats the label.
    pub week_start: i64,
    pub count: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Statistics {
    pub games_owned: i64,
    pub games_tracked: i64,
    pub games_perfect: i64,
    pub achievements_total: i64,
    pub achievements_unlocked: i64,
    pub completion_percent: Option<f64>,
    pub distribution: Vec<Bucket>,
    pub rarest: Vec<RarestUnlock>,
    pub top_playtime: Vec<PlaytimeEntry>,
    pub unlocks_by_week: Vec<WeekPoint>,
}

pub fn statistics(db: &Database, account_id: i64) -> Result<Statistics, AppError> {
    let games_owned = db.read(|conn| {
        conn.query_row(
            "SELECT COUNT(*) FROM owned_game WHERE account_id = ?1",
            params![account_id],
            |row| row.get::<_, i64>(0),
        )
    })?;

    // Per-game completion, only for games whose achievement totals are known.
    let per_game: Vec<(i64, i64)> = db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT g.achievement_total AS total,
                    (SELECT COUNT(*) FROM player_achievement pa
                     WHERE pa.account_id = o.account_id AND pa.appid = o.appid AND pa.is_unlocked = 1) AS unlocked
             FROM owned_game o JOIN game g ON g.appid = o.appid
             WHERE o.account_id = ?1 AND g.achievement_total > 0",
        )?;
        let rows = statement.query_map(params![account_id], |row| {
            Ok((row.get::<_, i64>(0)?, row.get::<_, i64>(1)?))
        })?;
        rows.collect()
    })?;

    let games_tracked = per_game.len() as i64;
    let achievements_total: i64 = per_game.iter().map(|(total, _)| total).sum();
    let achievements_unlocked: i64 = per_game.iter().map(|(_, unlocked)| unlocked).sum();
    let games_perfect = per_game
        .iter()
        .filter(|&&(total, unlocked)| total > 0 && unlocked >= total)
        .count() as i64;

    let mut buckets = [0i64; 6];
    for (total, unlocked) in &per_game {
        let percent = if *total > 0 {
            (*unlocked as f64 / *total as f64) * 100.0
        } else {
            0.0
        };
        let index = if percent >= 100.0 {
            5
        } else if percent >= 75.0 {
            4
        } else if percent >= 50.0 {
            3
        } else if percent >= 25.0 {
            2
        } else if percent > 0.0 {
            1
        } else {
            0
        };
        buckets[index] += 1;
    }

    let distribution = ["0%", "1-24%", "25-49%", "50-74%", "75-99%", "100%"]
        .iter()
        .zip(buckets.iter())
        .map(|(label, count)| Bucket {
            label: (*label).to_string(),
            count: *count,
        })
        .collect();

    let rarest = db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT pa.appid, g.name AS app_name, pa.api_name,
                    COALESCE(ad.display_name, pa.api_name) AS display_name,
                    ad.icon_url, ar.percent, pa.unlocked_at
             FROM player_achievement pa
             JOIN achievement_rarity ar ON ar.appid = pa.appid AND ar.api_name = pa.api_name
             JOIN game g ON g.appid = pa.appid
             LEFT JOIN achievement_definition ad ON ad.appid = pa.appid AND ad.api_name = pa.api_name
             WHERE pa.account_id = ?1 AND pa.is_unlocked = 1
             ORDER BY ar.percent ASC
             LIMIT 10",
        )?;
        let rows = statement.query_map(params![account_id], |row| {
            Ok(RarestUnlock {
                appid: row.get("appid")?,
                app_name: row.get("app_name")?,
                api_name: row.get("api_name")?,
                display_name: row.get("display_name")?,
                icon_url: row.get("icon_url")?,
                global_percent: row.get("percent")?,
                unlocked_at: row.get("unlocked_at")?,
            })
        })?;
        rows.collect()
    })?;

    let top_playtime = db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT o.appid, g.name, g.icon_hash, o.playtime_forever_min
             FROM owned_game o JOIN game g ON g.appid = o.appid
             WHERE o.account_id = ?1
             ORDER BY o.playtime_forever_min DESC
             LIMIT 8",
        )?;
        let rows = statement.query_map(params![account_id], |row| {
            let appid: i64 = row.get("appid")?;
            let icon_hash: Option<String> = row.get("icon_hash")?;
            Ok(PlaytimeEntry {
                appid,
                name: row.get("name")?,
                icon_url: icon_url(appid, icon_hash.as_deref()),
                minutes: row.get("playtime_forever_min")?,
            })
        })?;
        rows.collect()
    })?;

    // Weekly activity. The bucket key is formatted by SQLite but the label is
    // left to the UI: formatting an aggregate inside SQL returns NULL when the
    // group has no rows, which is how the earlier version produced a Null column.
    let unlocks_by_week: Vec<WeekPoint> = db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT MIN(occurred_at) AS week_start, COUNT(*) AS total
             FROM achievement_event
             WHERE account_id = ?1 AND kind = 'unlocked'
               AND occurred_at >= unixepoch('now', '-83 days')
             GROUP BY strftime('%Y-%W', occurred_at, 'unixepoch')
             ORDER BY week_start",
        )?;
        let rows = statement.query_map(params![account_id], |row| {
            Ok(WeekPoint {
                week_start: row.get("week_start")?,
                count: row.get::<_, i64>("total")?,
            })
        })?;
        rows.collect()
    })?;

    let completion_percent = if achievements_total > 0 {
        Some((achievements_unlocked as f64 / achievements_total as f64) * 100.0)
    } else {
        None
    };

    Ok(Statistics {
        games_owned,
        games_tracked,
        games_perfect,
        achievements_total,
        achievements_unlocked,
        completion_percent,
        distribution,
        rarest,
        top_playtime,
        unlocks_by_week,
    })
}

// --- local save progress ----------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalProgress {
    pub api_name: String,
    pub current: f64,
    pub target: f64,
    pub unit: Option<String>,
    pub observed_at: i64,
}

/// Stores one snapshot per declared rule from a game adapter.
///
/// `source = 'game_adapter'` and `confidence = 'detected'`: these values come
/// from the user's own save file, never from Steam, and are labelled as such.
pub fn replace_local_progress(
    db: &Database,
    account_id: i64,
    appid: i64,
    samples: &[crate::adapters::ProgressSample],
) -> Result<usize, AppError> {
    let now = now_unix();

    db.write(|conn| {
        let tx = conn.transaction()?;
        for sample in samples {
            tx.execute(
                "INSERT INTO progress_snapshot (
                    account_id, appid, api_name, current_value, target_value, unit,
                    source, confidence, observed_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'game_adapter', 'detected', ?7)",
                params![
                    account_id,
                    appid,
                    sample.api_name,
                    sample.current,
                    sample.target,
                    sample.unit,
                    now
                ],
            )?;
        }
        tx.commit()?;
        Ok(samples.len())
    })
}

/// The most recent adapter snapshot per achievement.
pub fn local_progress(
    db: &Database,
    account_id: i64,
    appid: i64,
) -> Result<Vec<LocalProgress>, AppError> {
    db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT ps.api_name, ps.current_value, ps.target_value, ps.unit, ps.observed_at
             FROM progress_snapshot ps
             JOIN (
                SELECT api_name, MAX(observed_at) AS newest
                FROM progress_snapshot
                WHERE account_id = ?1 AND appid = ?2 AND source = 'game_adapter'
                GROUP BY api_name
             ) latest
             ON latest.api_name = ps.api_name AND latest.newest = ps.observed_at
             WHERE ps.account_id = ?1 AND ps.appid = ?2 AND ps.source = 'game_adapter'",
        )?;
        let rows = statement.query_map(params![account_id, appid], |row| {
            Ok(LocalProgress {
                api_name: row.get("api_name")?,
                current: row.get("current_value")?,
                target: row.get("target_value")?,
                unit: row.get("unit")?,
                observed_at: row.get("observed_at")?,
            })
        })?;
        rows.collect()
    })
}

// --- retention --------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PruneReport {
    pub api_log: usize,
    pub session_events: usize,
    pub snapshots: usize,
}

/// Applies the retention policy documented in `docs/DATABASE_SCHEMA.md`.
///
/// Manual snapshots are never pruned: those are values the user typed.
pub fn prune_history(db: &Database) -> Result<PruneReport, AppError> {
    let now = now_unix();

    db.write(|conn| {
        let api_log = conn.execute(
            "DELETE FROM api_call_log WHERE called_at < ?1",
            params![now - 30 * 86_400],
        )?;
        let session_events = conn.execute(
            "DELETE FROM session_event WHERE occurred_at < ?1",
            params![now - 180 * 86_400],
        )?;
        let snapshots = conn.execute(
            "DELETE FROM progress_snapshot WHERE observed_at < ?1 AND source <> 'manual'",
            params![now - 90 * 86_400],
        )?;

        Ok(PruneReport {
            api_log,
            session_events,
            snapshots,
        })
    })
}

// --- activity ---------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DayActivity {
    /// Local date, `YYYY-MM-DD`.
    pub day: String,
    pub minutes: i64,
    pub sessions: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DayUnlocks {
    pub day: String,
    pub count: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MostPlayed {
    pub appid: i64,
    pub name: String,
    pub minutes: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Streaks {
    pub current: i64,
    pub longest: i64,
    pub last_active_day: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TierCount {
    pub label: String,
    pub min_percent: f64,
    pub count: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Activity {
    /// Days covered by the selected range, or 0 for all recorded history.
    pub range_days: i64,
    pub since: Option<String>,
    pub total_minutes: i64,
    pub sessions: i64,
    pub games_played: i64,
    pub achievements_unlocked: i64,
    pub most_played: Option<MostPlayed>,
    pub daily: Vec<DayActivity>,
    pub unlock_days: Vec<DayUnlocks>,
    pub streaks: Streaks,
    pub tiers: Vec<TierCount>,
}

fn range_cutoff(range: &str, now: i64) -> Option<i64> {
    match range {
        "7d" => Some(now - 7 * 86_400),
        "30d" => Some(now - 30 * 86_400),
        "365d" => Some(now - 365 * 86_400),
        _ => None,
    }
}

/// Play activity, streaks and mastery tiers derived from recorded sessions.
///
/// Steam does not expose a playtime history, so every figure here is based on
/// sessions Seikai itself observed. The UI says so rather than implying that
/// pre-install playtime is included.
pub fn activity(db: &Database, account_id: i64, range: &str) -> Result<Activity, AppError> {
    let now = now_unix();
    let cutoff = range_cutoff(range, now);
    let range_days = match range {
        "7d" => 7,
        "30d" => 30,
        "365d" => 365,
        _ => 0,
    };

    let daily: Vec<DayActivity> = db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT date(started_at, 'unixepoch', 'localtime') AS day,
                    COALESCE(SUM(duration_sec), 0) / 60 AS minutes,
                    COUNT(*) AS sessions
             FROM game_session
             WHERE account_id = ?1 AND ended_at IS NOT NULL
               AND (?2 IS NULL OR started_at >= ?2)
             GROUP BY day
             ORDER BY day",
        )?;
        let rows = statement.query_map(params![account_id, cutoff], |row| {
            Ok(DayActivity {
                day: row.get("day")?,
                minutes: row.get("minutes")?,
                sessions: row.get("sessions")?,
            })
        })?;
        rows.collect::<rusqlite::Result<Vec<_>>>()
    })?;

    let unlock_days: Vec<DayUnlocks> = db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT date(occurred_at, 'unixepoch', 'localtime') AS day, COUNT(*) AS total
             FROM achievement_event
             WHERE account_id = ?1 AND kind = 'unlocked'
               AND (?2 IS NULL OR occurred_at >= ?2)
             GROUP BY day
             ORDER BY day",
        )?;
        let rows = statement.query_map(params![account_id, cutoff], |row| {
            Ok(DayUnlocks {
                day: row.get("day")?,
                count: row.get("total")?,
            })
        })?;
        rows.collect::<rusqlite::Result<Vec<_>>>()
    })?;

    let total_minutes: i64 = daily.iter().map(|day| day.minutes).sum();
    let sessions: i64 = daily.iter().map(|day| day.sessions).sum();
    let achievements_unlocked: i64 = unlock_days.iter().map(|day| day.count).sum();
    let since = daily.first().map(|day| day.day.clone());

    let games_played: i64 = db.read(|conn| {
        conn.query_row(
            "SELECT COUNT(DISTINCT appid) FROM game_session
             WHERE account_id = ?1 AND ended_at IS NOT NULL
               AND (?2 IS NULL OR started_at >= ?2)",
            params![account_id, cutoff],
            |row| row.get(0),
        )
    })?;

    let most_played: Option<MostPlayed> = db.read(|conn| {
        conn.query_row(
            "SELECT s.appid, COALESCE(g.name, 'App ' || s.appid) AS name,
                    COALESCE(SUM(s.duration_sec), 0) / 60 AS minutes
             FROM game_session s
             LEFT JOIN game g ON g.appid = s.appid
             WHERE s.account_id = ?1 AND s.ended_at IS NOT NULL
               AND (?2 IS NULL OR s.started_at >= ?2)
             GROUP BY s.appid
             ORDER BY minutes DESC
             LIMIT 1",
            params![account_id, cutoff],
            |row| {
                Ok(MostPlayed {
                    appid: row.get("appid")?,
                    name: row.get("name")?,
                    minutes: row.get("minutes")?,
                })
            },
        )
        .optional()
    })?;

    // Streaks use the whole recorded history, not the selected range: a streak
    // that crosses the range boundary is still a streak.
    let (streak_days, today, last_active): (Vec<i64>, i64, Option<String>) = db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT DISTINCT CAST(julianday(date(started_at, 'unixepoch', 'localtime')) AS INTEGER) AS day
             FROM game_session
             WHERE account_id = ?1 AND ended_at IS NOT NULL
             ORDER BY day",
        )?;
        let rows = statement.query_map(params![account_id], |row| row.get::<_, i64>(0))?;
        let days = rows.collect::<rusqlite::Result<Vec<_>>>()?;
        let today: i64 = conn.query_row(
            "SELECT CAST(julianday(date('now', 'localtime')) AS INTEGER)",
            [],
            |row| row.get(0),
        )?;
        let last_active: Option<String> = conn
            .query_row(
                "SELECT date(started_at, 'unixepoch', 'localtime')
                 FROM game_session
                 WHERE account_id = ?1 AND ended_at IS NOT NULL
                 ORDER BY started_at DESC
                 LIMIT 1",
                params![account_id],
                |row| row.get(0),
            )
            .optional()?;
        Ok((days, today, last_active))
    })?;

    let streaks = compute_streaks(&streak_days, today, last_active);

    let tiers = db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT g.achievement_total AS total,
                    (SELECT COUNT(*) FROM player_achievement pa
                     WHERE pa.account_id = o.account_id AND pa.appid = o.appid AND pa.is_unlocked = 1) AS unlocked
             FROM owned_game o JOIN game g ON g.appid = o.appid
             WHERE o.account_id = ?1 AND g.achievement_total > 0",
        )?;
        let rows = statement.query_map(params![account_id], |row| {
            Ok((row.get::<_, i64>(0)?, row.get::<_, i64>(1)?))
        })?;
        rows.collect::<rusqlite::Result<Vec<_>>>()
    })?;

    let mut counts = [0i64; 5];
    for (total, unlocked) in tiers {
        if total <= 0 {
            continue;
        }
        let percent = (unlocked as f64 / total as f64) * 100.0;
        let index = if percent >= 100.0 {
            0
        } else if percent >= 76.0 {
            1
        } else if percent >= 51.0 {
            2
        } else if percent >= 26.0 {
            3
        } else if percent > 0.0 {
            4
        } else {
            continue;
        };
        counts[index] += 1;
    }

    let tier_definitions = [
        ("Diamond", 100.0),
        ("Platinum", 76.0),
        ("Gold", 51.0),
        ("Silver", 26.0),
        ("Bronze", 1.0),
    ];

    Ok(Activity {
        range_days,
        since,
        total_minutes,
        sessions,
        games_played,
        achievements_unlocked,
        most_played,
        daily,
        unlock_days,
        streaks,
        tiers: tier_definitions
            .iter()
            .zip(counts.iter())
            .map(|((label, min_percent), count)| TierCount {
                label: (*label).to_string(),
                min_percent: *min_percent,
                count: *count,
            })
            .collect(),
    })
}

fn compute_streaks(days: &[i64], today: i64, last_active_day: Option<String>) -> Streaks {
    if days.is_empty() {
        return Streaks {
            current: 0,
            longest: 0,
            last_active_day: None,
        };
    }

    let mut longest = 1i64;
    let mut run = 1i64;

    for window in days.windows(2) {
        match window {
            [previous, next] if *next == *previous + 1 => {
                run += 1;
                longest = longest.max(run);
            }
            _ => run = 1,
        }
    }

    // A streak counts as current only if it reaches today or yesterday.
    let last = *days.last().unwrap_or(&0);
    let mut current = 0i64;
    if last == today || last == today - 1 {
        current = 1;
        for window in days.windows(2).rev() {
            match window {
                [previous, next] if *next == *previous + 1 => current += 1,
                _ => break,
            }
        }
    }

    Streaks {
        current,
        longest,
        last_active_day,
    }
}

// --- export -----------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportGame {
    pub appid: i64,
    pub name: String,
    pub playtime_minutes: i64,
    pub last_played_at: Option<i64>,
    pub achievement_total: Option<i64>,
    pub achievement_unlocked: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportAchievement {
    pub appid: i64,
    pub api_name: String,
    pub display_name: String,
    pub is_unlocked: bool,
    pub unlocked_at: Option<i64>,
    pub global_percent: Option<f64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportPayload {
    pub exported_at: i64,
    pub app_version: String,
    pub account: Option<crate::repo::Account>,
    pub games: Vec<ExportGame>,
    pub achievements: Vec<ExportAchievement>,
    pub tracked: Vec<PinnedAchievement>,
    pub wishlist: Vec<WishlistItem>,
    pub sessions: Vec<SessionRecord>,
}

/// A portable snapshot of everything Seikai knows about this account.
pub fn export_payload(
    db: &Database,
    account_id: i64,
    app_version: &str,
) -> Result<ExportPayload, AppError> {
    let account = crate::repo::active_account(db)?;

    let games = db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT g.appid, g.name, o.playtime_forever_min, o.last_played_at, g.achievement_total,
                    (SELECT COUNT(*) FROM player_achievement pa
                     WHERE pa.account_id = o.account_id AND pa.appid = o.appid AND pa.is_unlocked = 1) AS unlocked
             FROM owned_game o JOIN game g ON g.appid = o.appid
             WHERE o.account_id = ?1
             ORDER BY o.playtime_forever_min DESC",
        )?;
        let rows = statement.query_map(params![account_id], |row| {
            Ok(ExportGame {
                appid: row.get("appid")?,
                name: row.get("name")?,
                playtime_minutes: row.get("playtime_forever_min")?,
                last_played_at: row.get("last_played_at")?,
                achievement_total: row.get("achievement_total")?,
                achievement_unlocked: row.get("unlocked")?,
            })
        })?;
        rows.collect::<rusqlite::Result<Vec<_>>>()
    })?;

    let achievements = db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT pa.appid, pa.api_name,
                    COALESCE(ad.display_name, pa.api_name) AS display_name,
                    pa.is_unlocked, pa.unlocked_at, ar.percent AS global_percent
             FROM player_achievement pa
             LEFT JOIN achievement_definition ad ON ad.appid = pa.appid AND ad.api_name = pa.api_name
             LEFT JOIN achievement_rarity ar ON ar.appid = pa.appid AND ar.api_name = pa.api_name
             WHERE pa.account_id = ?1
             ORDER BY pa.appid, pa.api_name",
        )?;
        let rows = statement.query_map(params![account_id], |row| {
            Ok(ExportAchievement {
                appid: row.get("appid")?,
                api_name: row.get("api_name")?,
                display_name: row.get("display_name")?,
                is_unlocked: row.get::<_, i64>("is_unlocked")? != 0,
                unlocked_at: row.get("unlocked_at")?,
                global_percent: row.get("global_percent")?,
            })
        })?;
        rows.collect::<rusqlite::Result<Vec<_>>>()
    })?;

    Ok(ExportPayload {
        exported_at: now_unix(),
        app_version: app_version.to_string(),
        account,
        games,
        achievements,
        tracked: list_pinned(db, account_id)?,
        wishlist: wishlist_list(db, account_id)?,
        sessions: recent_sessions(db, account_id, 500)?,
    })
}

/// Local date stamp for filenames, formatted by SQLite.
pub fn today_stamp(db: &Database) -> Result<String, AppError> {
    db.read(|conn| {
        conn.query_row(
            "SELECT strftime('%Y-%m-%d', 'now', 'localtime')",
            [],
            |row| row.get::<_, String>(0),
        )
    })
}

// --- history ----------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryEntry {
    /// `unlock` or `session`.
    pub kind: String,
    pub appid: i64,
    pub app_name: String,
    pub title: String,
    pub detail: Option<String>,
    pub icon_url: Option<String>,
    pub occurred_at: i64,
}

pub fn history(db: &Database, account_id: i64, limit: i64) -> Result<Vec<HistoryEntry>, AppError> {
    let mut entries: Vec<HistoryEntry> = db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT e.appid, g.name AS app_name,
                    COALESCE(ad.display_name, e.api_name) AS title,
                    ad.icon_url,
                    e.occurred_at
             FROM achievement_event e
             JOIN game g ON g.appid = e.appid
             LEFT JOIN achievement_definition ad ON ad.appid = e.appid AND ad.api_name = e.api_name
             WHERE e.account_id = ?1 AND e.kind = 'unlocked'
             ORDER BY e.occurred_at DESC
             LIMIT ?2",
        )?;
        let rows = statement.query_map(params![account_id, limit], |row| {
            Ok(HistoryEntry {
                kind: "unlock".to_string(),
                appid: row.get("appid")?,
                app_name: row.get("app_name")?,
                title: row.get("title")?,
                detail: None,
                icon_url: row.get("icon_url")?,
                occurred_at: row.get("occurred_at")?,
            })
        })?;
        rows.collect()
    })?;

    // Sessions are grouped per game per day: playing a game twice in one evening
    // should read as one entry with the total time, not two identical rows.
    let sessions: Vec<HistoryEntry> = db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT s.appid, COALESCE(g.name, 'App ' || s.appid) AS app_name,
                    COUNT(*) AS session_count,
                    COALESCE(SUM(COALESCE(s.duration_sec, 0)), 0) AS total_seconds,
                    MAX(s.started_at) AS last_started,
                    date(s.started_at, 'unixepoch', 'localtime') AS day
             FROM game_session s
             LEFT JOIN game g ON g.appid = s.appid
             WHERE s.account_id = ?1 AND s.ended_at IS NOT NULL
             GROUP BY day, s.appid
             ORDER BY last_started DESC
             LIMIT ?2",
        )?;
        let rows = statement.query_map(params![account_id, limit], |row| {
            let total_seconds: i64 = row.get("total_seconds")?;
            let session_count: i64 = row.get("session_count")?;
            let app_name: String = row.get("app_name")?;

            let detail = if session_count > 1 {
                format!(
                    "{} across {} sessions",
                    format_playtime(total_seconds),
                    session_count
                )
            } else {
                format_playtime(total_seconds)
            };

            Ok(HistoryEntry {
                kind: "session".to_string(),
                appid: row.get("appid")?,
                app_name: app_name.clone(),
                title: format!("Played {app_name}"),
                detail: Some(detail),
                icon_url: None,
                occurred_at: row.get("last_started")?,
            })
        })?;
        rows.collect()
    })?;

    entries.extend(sessions);
    entries.sort_by_key(|entry| std::cmp::Reverse(entry.occurred_at));
    entries.truncate(limit as usize);
    Ok(entries)
}

fn format_playtime(seconds: i64) -> String {
    let minutes = seconds.max(0) / 60;

    if minutes < 60 {
        return format!("{minutes} min");
    }

    let hours = minutes as f64 / 60.0;

    if hours >= 100.0 {
        // 2,327 h reads better than 2327.0 h in a list.
        format!("{} h", group_thousands(hours.round() as i64))
    } else {
        format!("{hours:.1} h")
    }
}

fn group_thousands(value: i64) -> String {
    let digits = value.to_string();
    let mut grouped = String::with_capacity(digits.len() + digits.len() / 3);

    for (index, character) in digits.chars().enumerate() {
        if index > 0 && (digits.len() - index).is_multiple_of(3) {
            grouped.push(',');
        }
        grouped.push(character);
    }

    grouped
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::database::Database;

    fn test_db() -> Database {
        let db = Database::open_in_memory().expect("open in-memory db");
        db.migrate().expect("migrate");
        db
    }

    fn test_account(db: &Database) -> i64 {
        crate::repo::upsert_account(db, "76561197960287930", "Tester", None, None, 3)
            .expect("account")
            .id
    }

    #[test]
    fn streaks_count_consecutive_days_ending_today() {
        let today = 20_000;
        let days = [today - 2, today - 1, today];

        let streaks = compute_streaks(&days, today, Some("2026-12-05".to_string()));
        assert_eq!(streaks.current, 3);
        assert_eq!(streaks.longest, 3);
        assert_eq!(streaks.last_active_day.as_deref(), Some("2026-12-05"));
    }

    #[test]
    fn streaks_keep_the_longest_run_even_when_it_ended() {
        let today = 20_000;
        // Four consecutive days, then a gap, then one recent day.
        let days = [today - 10, today - 9, today - 8, today - 7, today];

        let streaks = compute_streaks(&days, today, None);
        assert_eq!(streaks.current, 1, "only today is consecutive");
        assert_eq!(streaks.longest, 4);
    }

    #[test]
    fn a_streak_ending_yesterday_still_counts_as_current() {
        let today = 20_000;
        let days = [today - 2, today - 1];
        assert_eq!(compute_streaks(&days, today, None).current, 2);
    }

    #[test]
    fn a_stale_streak_is_not_current() {
        let today = 20_000;
        let days = [today - 9, today - 8];
        let streaks = compute_streaks(&days, today, None);
        assert_eq!(streaks.current, 0);
        assert_eq!(streaks.longest, 2);
    }

    #[test]
    fn no_sessions_means_no_streak() {
        let streaks = compute_streaks(&[], 20_000, None);
        assert_eq!(streaks.current, 0);
        assert_eq!(streaks.longest, 0);
        assert!(streaks.last_active_day.is_none());
    }

    #[test]
    fn history_merges_sessions_of_the_same_game_per_day() {
        let db = test_db();
        let account = test_account(&db);
        let started = now_unix() - 3_600;

        db.write(|conn| {
            conn.execute(
                "INSERT OR IGNORE INTO game (appid, name) VALUES (230410, 'Warframe')",
                [],
            )?;
            for offset in [0_i64, 900] {
                conn.execute(
                    "INSERT INTO game_session
                       (account_id, appid, started_at, ended_at, duration_sec, detection_source)
                     VALUES (?1, 230410, ?2, ?3, 240, 'steam_registry')",
                    params![account, started + offset, started + offset + 240],
                )?;
            }
            Ok(())
        })
        .expect("seed sessions");

        let entries = history(&db, account, 20).expect("history");
        let sessions: Vec<_> = entries
            .iter()
            .filter(|entry| entry.kind == "session")
            .collect();

        assert_eq!(sessions.len(), 1, "two sessions of one game must merge");
        let detail = sessions[0].detail.clone().unwrap_or_default();
        assert!(
            detail.contains("across 2 sessions"),
            "expected the merged count, got: {detail}"
        );
        assert!(
            detail.contains("8 min"),
            "expected the summed time, got: {detail}"
        );
    }

    #[test]
    fn playtime_formatting_is_compact() {
        assert_eq!(format_playtime(0), "0 min");
        assert_eq!(format_playtime(59 * 60), "59 min");
        assert_eq!(format_playtime(90 * 60), "1.5 h");
        assert_eq!(format_playtime(2_327 * 3_600), "2,327 h");
        assert_eq!(group_thousands(999), "999");
        assert_eq!(group_thousands(1_000), "1,000");
        assert_eq!(group_thousands(1_234_567), "1,234,567");
    }

    #[test]
    fn settings_round_trip_and_fall_back() {
        let db = test_db();

        assert_eq!(setting_get(&db, "tracking.enabled").unwrap(), None);
        assert!(setting_bool(&db, "tracking.enabled", true).unwrap());
        assert_eq!(setting_i64(&db, "tracking.poll_seconds", 120).unwrap(), 120);

        setting_set(&db, "tracking.enabled", "0").unwrap();
        setting_set(&db, "tracking.poll_seconds", "300").unwrap();

        assert!(!setting_bool(&db, "tracking.enabled", true).unwrap());
        assert_eq!(setting_i64(&db, "tracking.poll_seconds", 120).unwrap(), 300);

        // Re-setting replaces rather than duplicating.
        setting_set(&db, "tracking.enabled", "1").unwrap();
        assert!(setting_bool(&db, "tracking.enabled", false).unwrap());
    }

    #[test]
    fn session_lifecycle_records_a_duration() {
        let db = test_db();
        let account = test_account(&db);

        assert!(open_session_record(&db, account).unwrap().is_none());

        let session_id = open_session(&db, account, 440, "steam_registry").expect("open session");
        let open = open_session_record(&db, account)
            .unwrap()
            .expect("open session");
        assert_eq!(open.id, session_id);
        assert_eq!(open.appid, 440);
        assert_eq!(open.ended_at, None);

        close_session(&db, session_id, 440, "exited").expect("close");

        assert!(open_session_record(&db, account).unwrap().is_none());
        let sessions = recent_sessions(&db, account, 10).unwrap();
        assert_eq!(sessions.len(), 1);
        assert!(sessions[0].ended_at.is_some(), "session must be closed");
        assert!(sessions[0].duration_sec.is_some());
    }

    #[test]
    fn orphan_sessions_are_closed_on_recovery() {
        let db = test_db();
        let account = test_account(&db);
        open_session(&db, account, 440, "steam_registry").unwrap();

        let closed = close_orphan_sessions(&db, "app_closed").unwrap();
        assert_eq!(closed, 1);
        assert!(open_session_record(&db, account).unwrap().is_none());
        assert_eq!(close_orphan_sessions(&db, "app_closed").unwrap(), 0);
    }

    #[test]
    fn pinning_keeps_manual_counters_and_notes() {
        let db = test_db();
        let account = test_account(&db);

        pin_achievement(&db, account, 440, "ACH_ONE").expect("pin");
        pin_achievement(&db, account, 440, "ACH_TWO").expect("pin");

        let pinned = list_pinned(&db, account).unwrap();
        assert_eq!(pinned.len(), 2);
        assert!(pinned.iter().all(|item| !item.is_unlocked));
        assert!(pinned[0].sort_order < pinned[1].sort_order);

        set_manual_counter(
            &db,
            account,
            440,
            "ACH_ONE",
            Some(47.0),
            Some(100.0),
            Some("kills"),
        )
        .unwrap();
        set_target_note(&db, account, 440, "ACH_ONE", Some("farm on Dustbowl")).unwrap();

        let pinned = list_pinned(&db, account).unwrap();
        let first = pinned
            .iter()
            .find(|item| item.api_name == "ACH_ONE")
            .expect("pinned row");
        assert_eq!(first.manual_current, Some(47.0));
        assert_eq!(first.manual_target, Some(100.0));
        assert_eq!(first.manual_unit.as_deref(), Some("kills"));
        assert_eq!(first.target_note.as_deref(), Some("farm on Dustbowl"));

        unpin_achievement(&db, account, 440, "ACH_ONE").unwrap();
        assert_eq!(list_pinned(&db, account).unwrap().len(), 1);
    }

    #[test]
    fn wishlist_adds_and_removes() {
        let db = test_db();
        let account = test_account(&db);

        assert!(wishlist_list(&db, account).unwrap().is_empty());

        wishlist_add(&db, account, 570, Some("next sale")).unwrap();
        let items = wishlist_list(&db, account).unwrap();
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].note.as_deref(), Some("next sale"));
        assert!(!items[0].is_owned);

        wishlist_remove(&db, account, 570).unwrap();
        assert!(wishlist_list(&db, account).unwrap().is_empty());
    }

    #[test]
    fn statistics_of_an_empty_library_are_neutral() {
        let db = test_db();
        let account = test_account(&db);

        let stats = statistics(&db, account).expect("statistics");
        assert_eq!(stats.games_owned, 0);
        assert_eq!(stats.games_tracked, 0);
        assert_eq!(stats.completion_percent, None, "unknown, not zero");
        assert_eq!(stats.distribution.len(), 6);
        assert!(stats.distribution.iter().all(|bucket| bucket.count == 0));
        assert!(stats.rarest.is_empty());
        assert!(stats.unlocks_by_week.is_empty());
    }

    /// Regression: the weekly buckets used to be labelled by a `strftime()` call
    /// wrapped around `MIN(occurred_at)`, which produced a NULL column and broke
    /// the Statistics screen. Returning the raw timestamp fixed it.
    #[test]
    fn statistics_include_weekly_unlock_activity() {
        let db = test_db();
        let account = test_account(&db);

        db.write(|conn| {
            conn.execute(
                "INSERT OR IGNORE INTO game (appid, name) VALUES (440, 'Team Fortress 2')",
                [],
            )?;
            conn.execute(
                "INSERT INTO achievement_event
                   (account_id, appid, api_name, kind, new_value, occurred_at, source)
                 VALUES (?1, 440, 'ACH_ONE', 'unlocked', 1, ?2, 'steam_web_api')",
                params![account, now_unix()],
            )?;
            Ok(())
        })
        .expect("seed event");

        let stats = statistics(&db, account).expect("statistics");
        assert_eq!(stats.unlocks_by_week.len(), 1, "one week of activity");
        assert_eq!(stats.unlocks_by_week[0].count, 1);
        assert!(
            stats.unlocks_by_week[0].week_start > 0,
            "week buckets must carry a real timestamp, not NULL"
        );
    }
}
