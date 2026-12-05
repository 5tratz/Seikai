//! Orchestration between the Steam client and the local cache.
//!
//! Sync functions are the only place that both talks to Valve and writes to
//! SQLite, so cache expiry, privacy handling and quota rules live here.

use serde::Serialize;

use crate::database::Database;
use crate::error::AppError;
use crate::repo;
use crate::steam::{SteamClient, SteamError, credentials, models::SchemaAchievement};

/// Accepts a SteamID64, a profile URL (`/profiles/…` or `/id/…`), or a vanity name.
fn parse_identifier(input: &str) -> Identifier {
    let trimmed = input.trim().trim_end_matches('/');

    if trimmed.len() == 17 && trimmed.chars().all(|character| character.is_ascii_digit()) {
        return Identifier::SteamId(trimmed.to_string());
    }

    if let Some(rest) = trimmed.split("/profiles/").nth(1) {
        let candidate: String = rest.chars().take_while(char::is_ascii_digit).collect();
        if candidate.len() == 17 {
            return Identifier::SteamId(candidate);
        }
    }

    if let Some(rest) = trimmed.split("/id/").nth(1) {
        let vanity: String = rest
            .chars()
            .take_while(|character| {
                character.is_ascii_alphanumeric() || *character == '_' || *character == '-'
            })
            .collect();
        if !vanity.is_empty() {
            return Identifier::Vanity(vanity);
        }
    }

    // Bare vanity name, e.g. "gaben".
    if !trimmed.is_empty()
        && trimmed.chars().all(|character| {
            character.is_ascii_alphanumeric() || character == '_' || character == '-'
        })
        && !trimmed.contains(' ')
    {
        return Identifier::Vanity(trimmed.to_string());
    }

    Identifier::Unknown
}

enum Identifier {
    SteamId(String),
    Vanity(String),
    Unknown,
}

async fn resolve_steamid(client: &SteamClient, input: &str) -> Result<String, SteamError> {
    match parse_identifier(input) {
        Identifier::SteamId(steamid) => Ok(steamid),
        Identifier::Vanity(vanity) => client.resolve_vanity(&vanity).await,
        Identifier::Unknown => Err(SteamError::NotFound(
            "enter a SteamID64, a profile URL, or a custom profile name".to_string(),
        )),
    }
}

fn require_key() -> Result<String, AppError> {
    credentials::load()?.ok_or_else(|| {
        AppError::Credentials(
            "No Steam Web API key is stored. Add one in Settings to continue.".to_string(),
        )
    })
}

fn require_account(db: &Database) -> Result<repo::Account, AppError> {
    repo::active_account(db)?.ok_or_else(|| {
        SteamError::NotFound(
            "No Steam account is linked yet. Add your profile to continue.".to_string(),
        )
        .into()
    })
}

/// Validates the key and the profile, stores the key in Credential Manager and
/// records the account locally. Nothing is trusted until Steam confirms both.
pub async fn link_account(
    db: &Database,
    api_key: &str,
    profile: &str,
) -> Result<repo::Account, AppError> {
    let trimmed = api_key.trim();
    if trimmed.len() < 8 {
        return Err(AppError::Credentials(
            "That does not look like a Steam Web API key.".to_string(),
        ));
    }

    let client = SteamClient::new(trimmed.to_string())?;
    let steamid = resolve_steamid(&client, profile).await?;
    let summary = client.player_summary(&steamid).await?;

    let account = repo::upsert_account(
        db,
        &summary.steamid,
        &summary.personaname,
        summary
            .avatarfull
            .as_deref()
            .or(summary.avatarmedium.as_deref()),
        Some(&summary.profileurl),
        summary.communityvisibilitystate,
    )?;

    // Only persist the key once Steam has accepted it.
    credentials::store(trimmed)?;
    Ok(account)
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LibrarySync {
    pub games: usize,
    pub synced_at: i64,
}

pub async fn sync_library(db: &Database) -> Result<LibrarySync, AppError> {
    let account = require_account(db)?;
    let client = SteamClient::new(require_key()?)?;
    sync_library_with(db, &client, &account).await
}

/// Library sync with an explicit client and account.
///
/// Split out so the pipeline can be tested end to end without touching the
/// user's Credential Manager.
pub async fn sync_library_with(
    db: &Database,
    client: &SteamClient,
    account: &repo::Account,
) -> Result<LibrarySync, AppError> {
    let owned = client.owned_games(&account.steamid64).await?;
    let games = repo::replace_library(db, account.id, &owned.games)?;
    repo::touch_account_sync(db, account.id)?;

    // Delisted games come back as "ValveTestApp<id>" or with no name at all.
    // The store endpoint still knows them, so fill those in after an import.
    if let Err(error) = repair_game_names(db, client, 80).await {
        tracing::warn!(%error, "game name repair failed");
    }

    tracing::info!(games, "library synced");
    Ok(LibrarySync {
        games,
        synced_at: repo::now_unix(),
    })
}

/// Replaces placeholder or missing game names with the store title.
///
/// Only rows that need it are queried, and the store endpoint is not billed
/// against the Web API quota, so this is cheap after the first repair.
pub async fn repair_game_names(
    db: &Database,
    client: &SteamClient,
    limit: usize,
) -> Result<usize, AppError> {
    let stale = repo::games_needing_name_repair(db, limit)?;
    let mut repaired = 0;

    for appid in stale {
        match client.store_app_name(appid).await {
            Ok(Some(name)) if !repo::is_placeholder_name(&name) => {
                repo::set_game_name(db, appid, &name)?;
                repaired += 1;
                tracing::info!(appid, %name, "repaired a placeholder game name");
            }
            Ok(_) => {}
            Err(error) => tracing::debug!(%error, appid, "store name lookup failed"),
        }

        tokio::time::sleep(std::time::Duration::from_millis(120)).await;
    }

    Ok(repaired)
}

/// Repairs names from the cache at startup, so existing libraries heal without a
/// full refresh. Does nothing when no account is linked.
pub async fn repair_cached_names(db: &Database) -> Result<usize, AppError> {
    let client = SteamClient::new(require_key()?)?;
    repair_game_names(db, &client, 60).await
}

/// Reads only the player's unlock state. Used by the tracking loop, which must
/// stay cheap: one request per poll instead of a full schema refresh.
pub async fn fetch_player_achievements(
    client: &SteamClient,
    steamid64: &str,
    appid: i64,
) -> Result<Vec<crate::steam::models::PlayerAchievement>, SteamError> {
    let player = client.player_achievements(steamid64, appid).await?;
    Ok(player.achievements)
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GameSync {
    pub appid: i64,
    pub schema_achievements: usize,
    pub rarity_entries: usize,
    /// Present when the player's unlock state could be read.
    pub unlock_state: Option<repo::AchievementSync>,
    /// Set when the profile's game details are private; the schema is still usable.
    pub privacy_error: Option<String>,
    pub synced_at: i64,
}

/// Refreshes one game: definitions, global rarity and the player's unlock state.
///
/// A private profile is not a failure - the achievement list is still shown, with
/// a clear explanation that unlock state is unavailable.
pub async fn sync_game(db: &Database, appid: i64) -> Result<GameSync, AppError> {
    let account = require_account(db)?;
    let client = SteamClient::new(require_key()?)?;
    sync_game_with(db, &client, &account, appid).await
}

/// Game sync with an explicit client and account (see `sync_library_with`).
pub async fn sync_game_with(
    db: &Database,
    client: &SteamClient,
    account: &repo::Account,
    appid: i64,
) -> Result<GameSync, AppError> {
    let schema = client.schema(appid).await?;
    let achievements: Vec<SchemaAchievement> = schema
        .available_game_stats
        .map(|stats| stats.achievements)
        .unwrap_or_default();

    repo::replace_schema(db, appid, Some(&schema.game_name), &achievements)?;

    // Rarity is nice-to-have; never fail a sync because of it.
    let rarity_entries = match client.global_percentages(appid).await {
        Ok(percentages) => {
            repo::replace_rarity(db, appid, &percentages)?;
            percentages.len()
        }
        Err(error) => {
            tracing::warn!(appid, %error, "global achievement percentages unavailable");
            0
        }
    };

    let (unlock_state, privacy_error) =
        match client.player_achievements(&account.steamid64, appid).await {
            Ok(player) => {
                // Steam echoes back who the payload belongs to; never cache a
                // payload for a different account if that ever diverges.
                let mismatched = player
                    .steam_id
                    .as_deref()
                    .is_some_and(|returned| returned != account.steamid64);

                if mismatched {
                    tracing::warn!(
                        appid,
                        "Steam returned achievement state for a different account; ignoring it"
                    );
                    return Err(SteamError::Decode(
                        "Steam returned data for a different account".to_string(),
                    )
                    .into());
                }

                tracing::debug!(
                    appid,
                    game = player.game_name.as_deref().unwrap_or("unknown"),
                    achievements = player.achievements.len(),
                    "player achievement state received"
                );

                (
                    Some(repo::replace_player_achievements(
                        db,
                        account.id,
                        appid,
                        &player.achievements,
                    )?),
                    None,
                )
            }
            Err(SteamError::ProfileNotPublic(message)) => (None, Some(message)),
            Err(SteamError::NoStats) => (
                None,
                Some("Steam has no achievement data for this game.".to_string()),
            ),
            Err(other) => return Err(other.into()),
        };

    Ok(GameSync {
        appid,
        schema_achievements: achievements.len(),
        rarity_entries,
        unlock_state,
        privacy_error,
        synced_at: repo::now_unix(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_profile_urls_and_ids() {
        let fifteen = "76561197960287930";

        assert!(matches!(parse_identifier(fifteen), Identifier::SteamId(id) if id == fifteen));
        assert!(matches!(
            parse_identifier("https://steamcommunity.com/profiles/76561197960287930/"),
            Identifier::SteamId(id) if id == fifteen
        ));
        assert!(matches!(
            parse_identifier("https://steamcommunity.com/id/gaben"),
            Identifier::Vanity(name) if name == "gaben"
        ));
        assert!(matches!(parse_identifier("gaben"), Identifier::Vanity(name) if name == "gaben"));
        assert!(matches!(
            parse_identifier("not a profile!"),
            Identifier::Unknown
        ));
    }
}
