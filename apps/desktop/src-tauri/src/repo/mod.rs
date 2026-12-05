//! Typed read/write access to the local cache.
//!
//! Everything here is plain SQL against the schema in `migrations/`. The Steam
//! client writes through these functions; the frontend only ever reads DTOs.

use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::{OptionalExtension, Row, params};
use serde::Serialize;

use crate::database::Database;
use crate::error::AppError;
use crate::steam::models::{GlobalAchievement, OwnedGame, PlayerAchievement, SchemaAchievement};

mod extras;

pub use extras::*;

pub fn now_unix() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs() as i64)
        .unwrap_or(0)
}

/// A name Steam uses when it has no real title, e.g. "ValveTestApp34220".
pub fn is_placeholder_name(name: &str) -> bool {
    let trimmed = name.trim();
    trimmed.is_empty() || trimmed.starts_with("ValveTestApp")
}

/// Games whose stored name is missing or a Steam placeholder, oldest first.
///
/// The store API still knows delisted games, so these can usually be repaired.
pub fn games_needing_name_repair(db: &Database, limit: usize) -> Result<Vec<i64>, AppError> {
    db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT appid FROM game
             WHERE TRIM(COALESCE(name, '')) = ''
                OR name LIKE 'ValveTestApp%'
                OR name = 'App ' || appid
             ORDER BY appid
             LIMIT ?1",
        )?;

        let rows = statement.query_map(params![limit as i64], |row| row.get::<_, i64>(0))?;
        rows.collect()
    })
}

pub fn set_game_name(db: &Database, appid: i64, name: &str) -> Result<(), AppError> {
    db.write(|conn| {
        conn.execute(
            "UPDATE game SET name = ?2 WHERE appid = ?1",
            params![appid, name],
        )?;
        Ok(())
    })
}

/// Builds an achievement icon URL.
///
/// Steam's schema is inconsistent: most games return a bare hash, but some (Arma 3
/// among them) return a complete `https://` URL. Treating a full URL as a hash
/// produced `.../apps/107410/https://...jpg`, which 404s and left the icon blank.
pub(crate) fn icon_url(appid: i64, value: Option<&str>) -> Option<String> {
    let value = value?.trim();

    if value.is_empty() {
        return None;
    }

    if let Some(rest) = value.strip_prefix("http://") {
        // The webview blocks insecure images, so upgrade rather than lose the icon.
        return Some(format!("https://{rest}"));
    }

    if value.starts_with("https://") {
        return Some(value.to_string());
    }

    Some(format!(
        "https://media.steampowered.com/steamcommunity/public/images/apps/{appid}/{value}.jpg"
    ))
}

pub(crate) fn header_url(appid: i64) -> String {
    format!("https://cdn.cloudflare.steamstatic.com/steam/apps/{appid}/header.jpg")
}

/// Steam's wide hero art, roughly 3:1. Used for banners where header.jpg would be
/// cropped badly.
pub(crate) fn hero_url(appid: i64) -> String {
    format!("https://cdn.cloudflare.steamstatic.com/steam/apps/{appid}/library_hero.jpg")
}

fn visibility_name(state: i32) -> &'static str {
    match state {
        3 => "public",
        2 => "friends",
        1 => "private",
        _ => "unknown",
    }
}

fn rarity_bucket(percent: f64) -> &'static str {
    if percent >= 50.0 {
        "common"
    } else if percent >= 20.0 {
        "uncommon"
    } else if percent >= 5.0 {
        "rare"
    } else if percent >= 1.0 {
        "very_rare"
    } else {
        "ultra_rare"
    }
}

// --- account ----------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Account {
    pub id: i64,
    pub steamid64: String,
    pub persona_name: String,
    pub avatar_url: Option<String>,
    pub profile_url: Option<String>,
    pub visibility: String,
    pub linked_at: i64,
    pub last_synced_at: Option<i64>,
}

fn account_from_row(row: &Row<'_>) -> rusqlite::Result<Account> {
    Ok(Account {
        id: row.get("id")?,
        steamid64: row.get("steamid64")?,
        persona_name: row.get("persona_name")?,
        avatar_url: row.get("avatar_url")?,
        profile_url: row.get("profile_url")?,
        visibility: row.get("visibility")?,
        linked_at: row.get("linked_at")?,
        last_synced_at: row.get("last_synced_at")?,
    })
}

pub fn active_account(db: &Database) -> Result<Option<Account>, AppError> {
    db.read(|conn| {
        conn.query_row(
            "SELECT id, steamid64, persona_name, avatar_url, profile_url, visibility, linked_at,
                    last_synced_at
             FROM account WHERE is_active = 1 ORDER BY id LIMIT 1",
            [],
            account_from_row,
        )
        .optional()
    })
}

pub fn upsert_account(
    db: &Database,
    steamid64: &str,
    persona_name: &str,
    avatar_url: Option<&str>,
    profile_url: Option<&str>,
    visibility_state: i32,
) -> Result<Account, AppError> {
    let now = now_unix();
    let visibility = visibility_name(visibility_state);

    db.write(|conn| {
        let tx = conn.transaction()?;
        // One local account at a time: linking a different account replaces it,
        // and the cascade removes the previous account's cached player state.
        tx.execute(
            "DELETE FROM account WHERE steamid64 <> ?1",
            params![steamid64],
        )?;
        tx.execute(
            "INSERT INTO account (steamid64, persona_name, avatar_url, profile_url, visibility,
                                  linked_at, last_synced_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)
             ON CONFLICT (steamid64) DO UPDATE SET
                persona_name = excluded.persona_name,
                avatar_url   = excluded.avatar_url,
                profile_url  = excluded.profile_url,
                visibility   = excluded.visibility,
                last_synced_at = excluded.last_synced_at",
            params![
                steamid64,
                persona_name,
                avatar_url,
                profile_url,
                visibility,
                now
            ],
        )?;
        let account = tx.query_row(
            "SELECT id, steamid64, persona_name, avatar_url, profile_url, visibility, linked_at,
                    last_synced_at
             FROM account WHERE steamid64 = ?1",
            params![steamid64],
            account_from_row,
        )?;
        tx.commit()?;
        Ok(account)
    })
}

pub fn touch_account_sync(db: &Database, account_id: i64) -> Result<(), AppError> {
    db.write(|conn| {
        conn.execute(
            "UPDATE account SET last_synced_at = ?2 WHERE id = ?1",
            params![account_id, now_unix()],
        )?;
        Ok(())
    })
}

/// Removes the linked account and everything that cascades from it.
pub fn wipe_account(db: &Database) -> Result<(), AppError> {
    db.write(|conn| {
        conn.execute("DELETE FROM account", [])?;
        Ok(())
    })
}

// --- library ----------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryGame {
    pub appid: i64,
    pub name: String,
    pub icon_url: Option<String>,
    pub header_url: String,
    pub hero_url: String,
    pub playtime_minutes: i64,
    pub last_played_at: Option<i64>,
    pub has_community_visible_stats: bool,
    pub achievement_total: Option<i64>,
    pub achievement_unlocked: i64,
    pub completion_percent: Option<f64>,
}

fn library_from_row(row: &Row<'_>) -> rusqlite::Result<LibraryGame> {
    let appid: i64 = row.get("appid")?;
    let icon_hash: Option<String> = row.get("icon_hash")?;
    let total: Option<i64> = row.get("achievement_total")?;
    let unlocked: i64 = row.get("unlocked")?;

    let completion = match total {
        Some(total) if total > 0 => Some((unlocked as f64 / total as f64) * 100.0),
        _ => None,
    };

    Ok(LibraryGame {
        appid,
        name: row.get("name")?,
        icon_url: icon_url(appid, icon_hash.as_deref()),
        header_url: header_url(appid),
        hero_url: hero_url(appid),
        playtime_minutes: row.get("playtime_forever_min")?,
        last_played_at: row.get("last_played_at")?,
        has_community_visible_stats: row.get::<_, i64>("has_community_visible_stats")? != 0,
        achievement_total: total,
        achievement_unlocked: unlocked,
        completion_percent: completion,
    })
}

/// Replaces the cached library for an account in one transaction.
pub fn replace_library(
    db: &Database,
    account_id: i64,
    games: &[OwnedGame],
) -> Result<usize, AppError> {
    let now = now_unix();

    db.write(|conn| {
        let tx = conn.transaction()?;

        for game in games {
            // Steam omits the name for some delisted games. An empty string keeps
            // whatever we already stored, and the repair pass fills a new row.
            let name = game.name.clone().unwrap_or_default();

            tx.execute(
                "INSERT INTO game (appid, name, icon_hash, logo_hash, has_achievements)
                 VALUES (?1, ?2, ?3, ?4, ?5)
                 ON CONFLICT (appid) DO UPDATE SET
                    -- Never replace a real name with a blank or a Steam placeholder.
                    name = CASE
                        WHEN TRIM(COALESCE(excluded.name, '')) = '' THEN game.name
                        WHEN excluded.name LIKE 'ValveTestApp%'
                             AND game.name NOT LIKE 'ValveTestApp%'
                             AND TRIM(COALESCE(game.name, '')) <> '' THEN game.name
                        ELSE excluded.name
                    END,
                    icon_hash  = COALESCE(excluded.icon_hash, game.icon_hash),
                    logo_hash  = COALESCE(excluded.logo_hash, game.logo_hash),
                    has_achievements = MAX(game.has_achievements, excluded.has_achievements)",
                params![
                    game.appid,
                    name,
                    game.img_icon_url,
                    game.img_logo_url,
                    i64::from(game.has_community_visible_stats)
                ],
            )?;

            let last_played = game.rtime_last_played.filter(|value| *value > 0);

            tx.execute(
                "INSERT INTO owned_game (
                    account_id, appid, playtime_forever_min, playtime_2weeks_min,
                    playtime_windows_min, playtime_disconnected_min, last_played_at,
                    has_community_visible_stats, first_seen_at, last_synced_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9)
                 ON CONFLICT (account_id, appid) DO UPDATE SET
                    playtime_forever_min        = excluded.playtime_forever_min,
                    playtime_2weeks_min         = excluded.playtime_2weeks_min,
                    playtime_windows_min        = excluded.playtime_windows_min,
                    playtime_disconnected_min   = excluded.playtime_disconnected_min,
                    last_played_at              = COALESCE(excluded.last_played_at, owned_game.last_played_at),
                    has_community_visible_stats = excluded.has_community_visible_stats,
                    last_synced_at              = excluded.last_synced_at",
                params![
                    account_id,
                    game.appid,
                    game.playtime_forever,
                    game.playtime_2weeks,
                    game.playtime_windows_foreground,
                    game.playtime_disconnected,
                    last_played,
                    i64::from(game.has_community_visible_stats),
                    now
                ],
            )?;
        }

        // Drop games that are no longer owned (refunds, family changes).
        let owned: Vec<String> = games.iter().map(|game| game.appid.to_string()).collect();
        let payload = format!("[{}]", owned.join(","));
        tx.execute(
            "DELETE FROM owned_game
             WHERE account_id = ?1 AND appid NOT IN (SELECT value FROM json_each(?2))",
            params![account_id, payload],
        )?;

        tx.commit()?;
        Ok(games.len())
    })
}

pub fn library(
    db: &Database,
    account_id: i64,
    search: Option<&str>,
    sort: &str,
    filter: &str,
) -> Result<Vec<LibraryGame>, AppError> {
    let order = match sort {
        "name" => "g.name COLLATE NOCASE ASC",
        "completion" => "completion_percent ASC NULLS LAST, g.name COLLATE NOCASE",
        "playtime" => "o.playtime_forever_min DESC, g.name COLLATE NOCASE",
        "unplayed" => "o.playtime_forever_min ASC, g.name COLLATE NOCASE",
        _ => "o.last_played_at DESC NULLS LAST, g.name COLLATE NOCASE",
    };

    let filter_clause = match filter {
        "no_achievements" => "AND g.has_achievements = 0",
        "perfect" => {
            "AND g.achievement_total > 0
             AND (SELECT COUNT(*) FROM player_achievement pa
                  WHERE pa.account_id = o.account_id AND pa.appid = o.appid AND pa.is_unlocked = 1)
                 = g.achievement_total"
        }
        "incomplete" => {
            "AND g.achievement_total > 0 AND (
                SELECT COUNT(*) FROM player_achievement pa
                WHERE pa.account_id = o.account_id AND pa.appid = o.appid AND pa.is_unlocked = 1
             ) < g.achievement_total"
        }
        "unplayed" => "AND o.playtime_forever_min = 0",
        _ => "",
    };

    let sql = format!(
        "SELECT g.appid, g.name, g.icon_hash, o.playtime_forever_min, o.last_played_at,
                o.has_community_visible_stats, g.achievement_total,
                (SELECT COUNT(*) FROM player_achievement pa
                 WHERE pa.account_id = o.account_id AND pa.appid = o.appid AND pa.is_unlocked = 1) AS unlocked
         FROM owned_game o
         JOIN game g ON g.appid = o.appid
         WHERE o.account_id = ?1
           AND (?2 IS NULL OR g.name LIKE '%' || ?2 || '%' COLLATE NOCASE)
           {filter_clause}
         ORDER BY {order}"
    );

    db.read(|conn| {
        let mut statement = conn.prepare(&sql)?;
        let rows = statement.query_map(params![account_id, search], library_from_row)?;
        rows.collect()
    })
}

// --- game and achievements --------------------------------------------------

/// Whether the achievement list for a game is missing or old enough to refresh.
///
/// Used when a game starts: a title never opened before gets imported, and a
/// schema older than a week is refreshed so newly added achievements appear.
pub fn achievements_need_sync(db: &Database, appid: i64) -> Result<bool, AppError> {
    const WEEK: i64 = 7 * 24 * 60 * 60;

    db.read(|conn| {
        let row: Option<(i64, Option<i64>)> = conn
            .query_row(
                "SELECT COALESCE(achievement_total, 0), schema_fetched_at
                 FROM game WHERE appid = ?1",
                params![appid],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .optional()?;

        let (total, fetched_at) = row.unwrap_or((0, None));

        Ok(total == 0 || fetched_at.map(|at| now_unix() - at > WEEK).unwrap_or(true))
    })
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LatestUnlock {
    pub api_name: String,
    pub display_name: String,
    pub icon_url: Option<String>,
    pub unlocked_at: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GameSummary {
    #[serde(flatten)]
    pub game: LibraryGame,
    pub schema_synced_at: Option<i64>,
    pub achievements_synced_at: Option<i64>,
    pub latest_unlock: Option<LatestUnlock>,
}

pub fn game_summary(
    db: &Database,
    account_id: i64,
    appid: i64,
) -> Result<Option<GameSummary>, AppError> {
    db.read(|conn| {
        let summary = conn
            .query_row(
                "SELECT g.appid, g.name, g.icon_hash, o.playtime_forever_min, o.last_played_at,
                    o.has_community_visible_stats, g.achievement_total,
                    (SELECT COUNT(*) FROM player_achievement pa
                     WHERE pa.account_id = o.account_id AND pa.appid = o.appid AND pa.is_unlocked = 1) AS unlocked,
                    g.schema_fetched_at AS schema_synced_at,
                    (SELECT MAX(pa.last_observed_at) FROM player_achievement pa
                     WHERE pa.account_id = o.account_id AND pa.appid = o.appid) AS achievements_synced_at
             FROM owned_game o
             JOIN game g ON g.appid = o.appid
             WHERE o.account_id = ?1 AND g.appid = ?2",
                params![account_id, appid],
                |row| {
                    Ok(GameSummary {
                        game: library_from_row(row)?,
                        schema_synced_at: row.get("schema_synced_at")?,
                        achievements_synced_at: row.get("achievements_synced_at")?,
                        latest_unlock: None,
                    })
                },
            )
            .optional()?;

        let Some(mut summary) = summary else {
            return Ok(None);
        };

        summary.latest_unlock = conn
            .query_row(
                "SELECT pa.api_name, pa.unlocked_at,
                        COALESCE(ad.display_name, pa.api_name) AS display_name,
                        ad.icon_url
                 FROM player_achievement pa
                 LEFT JOIN achievement_definition ad
                        ON ad.appid = pa.appid AND ad.api_name = pa.api_name
                 WHERE pa.account_id = ?1 AND pa.appid = ?2 AND pa.is_unlocked = 1
                   AND pa.unlocked_at IS NOT NULL
                 ORDER BY pa.unlocked_at DESC
                 LIMIT 1",
                params![account_id, appid],
                |row| {
                    let icon: Option<String> = row.get("icon_url")?;
                    Ok(LatestUnlock {
                        api_name: row.get("api_name")?,
                        display_name: row.get("display_name")?,
                        icon_url: icon_url(appid, icon.as_deref()),
                        unlocked_at: row.get("unlocked_at")?,
                    })
                },
            )
            .optional()?;

        Ok(Some(summary))
    })
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Achievement {
    pub api_name: String,
    pub display_name: String,
    pub description: String,
    pub is_hidden: bool,
    pub is_unlocked: bool,
    pub unlocked_at: Option<i64>,
    pub icon_url: Option<String>,
    pub icon_gray_url: Option<String>,
    pub global_percent: Option<f64>,
    pub rarity: Option<String>,
}

pub fn achievements(
    db: &Database,
    account_id: i64,
    appid: i64,
) -> Result<Vec<Achievement>, AppError> {
    db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT ad.api_name, ad.display_name, ad.description, ad.is_hidden,
                    ad.icon_url, ad.icon_gray_url,
                    COALESCE(pa.is_unlocked, 0) AS is_unlocked,
                    pa.unlocked_at,
                    ar.percent AS global_percent,
                    ar.rarity_bucket AS rarity
             FROM achievement_definition ad
             LEFT JOIN player_achievement pa
                    ON pa.appid = ad.appid AND pa.api_name = ad.api_name AND pa.account_id = ?2
             LEFT JOIN achievement_rarity ar
                    ON ar.appid = ad.appid AND ar.api_name = ad.api_name
             WHERE ad.appid = ?1 AND ad.is_retired = 0
             ORDER BY COALESCE(pa.is_unlocked, 0) ASC,
                      ar.percent ASC NULLS LAST,
                      ad.display_name COLLATE NOCASE",
        )?;

        let rows = statement.query_map(params![appid, account_id], |row| {
            Ok(Achievement {
                api_name: row.get("api_name")?,
                display_name: row.get("display_name")?,
                description: row.get("description")?,
                is_hidden: row.get::<_, i64>("is_hidden")? != 0,
                is_unlocked: row.get::<_, i64>("is_unlocked")? != 0,
                unlocked_at: row.get("unlocked_at")?,
                icon_url: row.get("icon_url")?,
                icon_gray_url: row.get("icon_gray_url")?,
                global_percent: row.get("global_percent")?,
                rarity: row.get("rarity")?,
            })
        })?;

        rows.collect()
    })
}

/// Writes the achievement schema for a game and retires achievements Valve removed.
pub fn replace_schema(
    db: &Database,
    appid: i64,
    game_name: Option<&str>,
    achievements: &[SchemaAchievement],
) -> Result<(), AppError> {
    let now = now_unix();

    db.write(|conn| {
        let tx = conn.transaction()?;

        if let Some(name) = game_name {
            tx.execute(
                "UPDATE game SET name = ?2 WHERE appid = ?1",
                params![appid, name],
            )?;
        }

        for achievement in achievements {
            tx.execute(
                "INSERT INTO achievement_definition (
                    appid, api_name, display_name, description, is_hidden, icon_url,
                    icon_gray_url, default_value, first_seen_at, last_seen_at, is_retired
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9, 0)
                 ON CONFLICT (appid, api_name) DO UPDATE SET
                    display_name = excluded.display_name,
                    description  = excluded.description,
                    is_hidden    = excluded.is_hidden,
                    icon_url     = excluded.icon_url,
                    icon_gray_url = excluded.icon_gray_url,
                    last_seen_at = excluded.last_seen_at,
                    is_retired   = 0",
                params![
                    appid,
                    achievement.name,
                    achievement.display_name,
                    achievement.description,
                    i64::from(achievement.hidden != 0),
                    achievement.icon,
                    achievement.icongray,
                    achievement.defaultvalue.unwrap_or(0),
                    now
                ],
            )?;
        }

        tx.execute(
            "UPDATE achievement_definition
             SET is_retired = 1
             WHERE appid = ?1 AND last_seen_at < ?2",
            params![appid, now],
        )?;

        tx.execute(
            "UPDATE game SET
                has_achievements = CASE WHEN ?2 > 0 THEN 1 ELSE 0 END,
                achievement_total = ?2,
                schema_fetched_at = ?3
             WHERE appid = ?1",
            params![appid, achievements.len() as i64, now],
        )?;

        tx.commit()?;
        Ok(())
    })
}

pub fn replace_rarity(
    db: &Database,
    appid: i64,
    percentages: &[GlobalAchievement],
) -> Result<(), AppError> {
    let now = now_unix();

    db.write(|conn| {
        let tx = conn.transaction()?;
        for entry in percentages {
            tx.execute(
                "INSERT INTO achievement_rarity (appid, api_name, percent, rarity_bucket, fetched_at)
                 VALUES (?1, ?2, ?3, ?4, ?5)
                 ON CONFLICT (appid, api_name) DO UPDATE SET
                    percent = excluded.percent,
                    rarity_bucket = excluded.rarity_bucket,
                    fetched_at = excluded.fetched_at",
                params![
                    appid,
                    entry.name,
                    entry.percent,
                    rarity_bucket(entry.percent),
                    now
                ],
            )?;
        }
        tx.commit()?;
        Ok(())
    })
}

#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AchievementSync {
    pub total: usize,
    pub unlocked: usize,
    pub newly_unlocked: Vec<String>,
}

/// Replaces the player's unlock state and records newly observed unlocks.
pub fn replace_player_achievements(
    db: &Database,
    account_id: i64,
    appid: i64,
    achievements: &[PlayerAchievement],
) -> Result<AchievementSync, AppError> {
    let now = now_unix();

    db.write(|conn| {
        let tx = conn.transaction()?;
        let mut result = AchievementSync {
            total: achievements.len(),
            ..Default::default()
        };

        for achievement in achievements {
            if achievement.api_name.is_empty() {
                continue;
            }

            let unlocked = achievement.achieved != 0;
            // Steam reports unlocktime = 0 for locked achievements.
            let unlocked_at = if unlocked && achievement.unlocktime > 0 {
                Some(achievement.unlocktime)
            } else {
                None
            };

            let previous: Option<i64> = tx
                .query_row(
                    "SELECT is_unlocked FROM player_achievement
                     WHERE account_id = ?1 AND appid = ?2 AND api_name = ?3",
                    params![account_id, appid, achievement.api_name],
                    |row| row.get(0),
                )
                .optional()?;

            tx.execute(
                "INSERT INTO player_achievement (
                    account_id, appid, api_name, is_unlocked, unlocked_at,
                    first_observed_at, last_observed_at, source
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6, 'steam_web_api')
                 ON CONFLICT (account_id, appid, api_name) DO UPDATE SET
                    is_unlocked = excluded.is_unlocked,
                    unlocked_at = excluded.unlocked_at,
                    last_observed_at = excluded.last_observed_at",
                params![
                    account_id,
                    appid,
                    achievement.api_name,
                    i64::from(unlocked),
                    unlocked_at,
                    now
                ],
            )?;

            if unlocked {
                result.unlocked += 1;

                if previous != Some(1) {
                    result.newly_unlocked.push(achievement.api_name.clone());
                    tx.execute(
                        "INSERT INTO achievement_event (
                            account_id, appid, api_name, kind, new_value, occurred_at, source
                         ) VALUES (?1, ?2, ?3, 'unlocked', 1, ?4, 'steam_web_api')",
                        params![
                            account_id,
                            appid,
                            achievement.api_name,
                            unlocked_at.unwrap_or(now)
                        ],
                    )?;
                }
            }
        }

        tx.commit()?;
        Ok(result)
    })
}

// --- dashboard --------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecentUnlock {
    pub appid: i64,
    pub app_name: String,
    pub api_name: String,
    pub display_name: String,
    pub icon_url: Option<String>,
    pub unlocked_at: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Dashboard {
    pub games_owned: i64,
    pub games_with_achievements: i64,
    pub games_perfect: i64,
    pub achievements_unlocked: i64,
    pub achievements_total: i64,
    pub completion_percent: Option<f64>,
    pub recent_games: Vec<LibraryGame>,
    pub recent_unlocks: Vec<RecentUnlock>,
}

pub fn dashboard(db: &Database, account_id: i64) -> Result<Dashboard, AppError> {
    let games_owned: i64 = db.read(|conn| {
        conn.query_row(
            "SELECT COUNT(*) FROM owned_game WHERE account_id = ?1",
            params![account_id],
            |row| row.get(0),
        )
    })?;

    let games_with_achievements: i64 = db.read(|conn| {
        conn.query_row(
            "SELECT COUNT(*) FROM owned_game o JOIN game g ON g.appid = o.appid
             WHERE o.account_id = ?1 AND g.achievement_total > 0",
            params![account_id],
            |row| row.get(0),
        )
    })?;

    let achievements_total: i64 = db.read(|conn| {
        conn.query_row(
            "SELECT COALESCE(SUM(g.achievement_total), 0)
             FROM owned_game o JOIN game g ON g.appid = o.appid
             WHERE o.account_id = ?1 AND g.achievement_total > 0",
            params![account_id],
            |row| row.get(0),
        )
    })?;

    let achievements_unlocked: i64 = db.read(|conn| {
        conn.query_row(
            "SELECT COUNT(*) FROM player_achievement WHERE account_id = ?1 AND is_unlocked = 1",
            params![account_id],
            |row| row.get(0),
        )
    })?;

    let games_perfect: i64 = db.read(|conn| {
        conn.query_row(
            "SELECT COUNT(*) FROM owned_game o JOIN game g ON g.appid = o.appid
             WHERE o.account_id = ?1 AND g.achievement_total > 0
               AND (SELECT COUNT(*) FROM player_achievement pa
                    WHERE pa.account_id = o.account_id AND pa.appid = o.appid AND pa.is_unlocked = 1)
                   = g.achievement_total",
            params![account_id],
            |row| row.get(0),
        )
    })?;

    let recent_games = db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT g.appid, g.name, g.icon_hash, o.playtime_forever_min, o.last_played_at,
                    o.has_community_visible_stats, g.achievement_total,
                    (SELECT COUNT(*) FROM player_achievement pa
                     WHERE pa.account_id = o.account_id AND pa.appid = o.appid AND pa.is_unlocked = 1) AS unlocked
             FROM owned_game o JOIN game g ON g.appid = o.appid
             WHERE o.account_id = ?1 AND o.last_played_at IS NOT NULL
             ORDER BY o.last_played_at DESC
             LIMIT 6",
        )?;
        let rows = statement.query_map(params![account_id], library_from_row)?;
        rows.collect()
    })?;

    let recent_unlocks = db.read(|conn| {
        let mut statement = conn.prepare(
            "SELECT e.appid, g.name AS app_name, e.api_name,
                    COALESCE(ad.display_name, e.api_name) AS display_name,
                    ad.icon_url, e.occurred_at
             FROM achievement_event e
             JOIN game g ON g.appid = e.appid
             LEFT JOIN achievement_definition ad
                    ON ad.appid = e.appid AND ad.api_name = e.api_name
             WHERE e.account_id = ?1 AND e.kind = 'unlocked'
             ORDER BY e.occurred_at DESC
             LIMIT 8",
        )?;
        let rows = statement.query_map(params![account_id], |row| {
            Ok(RecentUnlock {
                appid: row.get("appid")?,
                app_name: row.get("app_name")?,
                api_name: row.get("api_name")?,
                display_name: row.get("display_name")?,
                icon_url: row.get("icon_url")?,
                unlocked_at: row.get("occurred_at")?,
            })
        })?;
        rows.collect()
    })?;

    let completion_percent = if achievements_total > 0 {
        Some((achievements_unlocked as f64 / achievements_total as f64) * 100.0)
    } else {
        None
    };

    Ok(Dashboard {
        games_owned,
        games_with_achievements,
        games_perfect,
        achievements_unlocked,
        achievements_total,
        completion_percent,
        recent_games,
        recent_unlocks,
    })
}

#[cfg(test)]
mod icon_url_tests {
    use super::icon_url;

    #[test]
    fn passes_through_absolute_steam_icon_urls() {
        let url =
            "https://steamcdn-a.akamaihd.net/steamcommunity/public/images/apps/107410/abc.jpg";
        assert_eq!(icon_url(107410, Some(url)).as_deref(), Some(url));
    }

    #[test]
    fn builds_a_cdn_url_from_a_bare_hash() {
        assert_eq!(
            icon_url(440, Some("abc123")).as_deref(),
            Some("https://media.steampowered.com/steamcommunity/public/images/apps/440/abc123.jpg")
        );
    }

    #[test]
    fn ignores_blank_values() {
        assert_eq!(icon_url(440, None), None);
        assert_eq!(icon_url(440, Some("   ")), None);
    }
}
