//! Wire types for the Steam Web API.
//!
//! Every field is optional or defaulted unless it is required to identify a row.
//! Valve adds fields without notice and omits others depending on privacy and
//! game configuration, so decoding must never fail on a missing key.
//!
//! Not every documented field is consumed yet; they are declared so the payload
//! shape is visible in one place and parsing stays tolerant.

#![allow(dead_code)]

use serde::{Deserialize, Deserializer};

/// `percent` arrives as a number for most games but as a string for some.
fn flexible_f64<'de, D>(deserializer: D) -> Result<f64, D::Error>
where
    D: Deserializer<'de>,
{
    let value = serde_json::Value::deserialize(deserializer)?;
    match value {
        serde_json::Value::Number(number) => number
            .as_f64()
            .ok_or_else(|| serde::de::Error::custom("percent is not representable as f64")),
        serde_json::Value::String(text) => text.parse().map_err(serde::de::Error::custom),
        serde_json::Value::Null => Ok(0.0),
        other => Err(serde::de::Error::custom(format!(
            "unexpected percent value: {other}"
        ))),
    }
}

// --- ISteamUser/GetPlayerSummaries -------------------------------------------

#[derive(Debug, Deserialize)]
pub struct PlayerSummariesResponse {
    pub response: PlayerSummaries,
}

#[derive(Debug, Default, Deserialize)]
pub struct PlayerSummaries {
    #[serde(default)]
    pub players: Vec<PlayerSummary>,
}

#[derive(Debug, Deserialize)]
pub struct PlayerSummary {
    pub steamid: String,
    #[serde(default)]
    pub personaname: String,
    #[serde(default)]
    pub profileurl: String,
    #[serde(default)]
    pub avatar: Option<String>,
    #[serde(default)]
    pub avatarmedium: Option<String>,
    #[serde(default)]
    pub avatarfull: Option<String>,
    #[serde(default)]
    pub avatarhash: Option<String>,
    /// 1 = private, 2 = friends only, 3 = public.
    #[serde(default)]
    pub communityvisibilitystate: i32,
}

// --- IPlayerService/GetOwnedGames -------------------------------------------

#[derive(Debug, Deserialize)]
pub struct OwnedGamesResponse {
    pub response: OwnedGames,
}

#[derive(Debug, Default, Deserialize)]
pub struct OwnedGames {
    /// Absent entirely when the profile's game details are not visible, which is
    /// how Seikai distinguishes "private" from "owns nothing".
    #[serde(default)]
    pub game_count: Option<i64>,
    #[serde(default)]
    pub games: Vec<OwnedGame>,
}

#[derive(Debug, Deserialize)]
pub struct OwnedGame {
    pub appid: i64,
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub playtime_forever: i64,
    #[serde(default)]
    pub playtime_2weeks: Option<i64>,
    #[serde(default)]
    pub img_icon_url: Option<String>,
    #[serde(default)]
    pub img_logo_url: Option<String>,
    #[serde(default)]
    pub has_community_visible_stats: bool,
    /// Present in live responses; not on Valve's wiki page.
    #[serde(default)]
    pub rtime_last_played: Option<i64>,
    #[serde(default)]
    pub playtime_windows_foreground: Option<i64>,
    #[serde(default)]
    pub playtime_disconnected: Option<i64>,
}

// --- ISteamUserStats/GetSchemaForGame ---------------------------------------

#[derive(Debug, Deserialize)]
pub struct SchemaResponse {
    pub game: SchemaGame,
}

#[derive(Debug, Default, Deserialize)]
pub struct SchemaGame {
    #[serde(default, rename = "gameName")]
    pub game_name: String,
    #[serde(default, rename = "gameVersion")]
    pub game_version: Option<String>,
    #[serde(default, rename = "availableGameStats")]
    pub available_game_stats: Option<AvailableGameStats>,
}

#[derive(Debug, Default, Deserialize)]
pub struct AvailableGameStats {
    #[serde(default)]
    pub achievements: Vec<SchemaAchievement>,
    #[serde(default)]
    pub stats: Vec<SchemaStat>,
}

#[derive(Debug, Deserialize)]
pub struct SchemaAchievement {
    pub name: String,
    #[serde(default, rename = "displayName")]
    pub display_name: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub hidden: i32,
    #[serde(default)]
    pub icon: Option<String>,
    #[serde(default)]
    pub icongray: Option<String>,
    #[serde(default)]
    pub defaultvalue: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct SchemaStat {
    pub name: String,
    #[serde(default, rename = "displayName")]
    pub display_name: Option<String>,
    #[serde(default)]
    pub defaultvalue: Option<f64>,
}

// --- ISteamUserStats/GetPlayerAchievements ----------------------------------

#[derive(Debug, Deserialize)]
pub struct PlayerAchievementsResponse {
    pub playerstats: PlayerAchievements,
}

#[derive(Debug, Default, Deserialize)]
pub struct PlayerAchievements {
    #[serde(default, rename = "steamID")]
    pub steam_id: Option<String>,
    #[serde(default, rename = "gameName")]
    pub game_name: Option<String>,
    #[serde(default)]
    pub success: bool,
    /// Present instead of `achievements` when the profile is not readable.
    #[serde(default)]
    pub error: Option<String>,
    #[serde(default)]
    pub achievements: Vec<PlayerAchievement>,
}

#[derive(Debug, Deserialize)]
pub struct PlayerAchievement {
    #[serde(default, rename = "apiname")]
    pub api_name: String,
    #[serde(default)]
    pub achieved: i32,
    /// Epoch seconds. 0 means locked; the ingest layer normalises it to NULL.
    #[serde(default)]
    pub unlocktime: i64,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub description: String,
}

// --- ISteamUserStats/GetGlobalAchievementPercentagesForApp ------------------

#[derive(Debug, Deserialize)]
pub struct GlobalPercentagesResponse {
    pub achievementpercentages: GlobalPercentages,
}

#[derive(Debug, Default, Deserialize)]
pub struct GlobalPercentages {
    #[serde(default)]
    pub achievements: Vec<GlobalAchievement>,
}

#[derive(Debug, Deserialize)]
pub struct GlobalAchievement {
    pub name: String,
    #[serde(default, deserialize_with = "flexible_f64")]
    pub percent: f64,
}

// --- ISteamUser/ResolveVanityURL --------------------------------------------

#[derive(Debug, Deserialize)]
pub struct ResolveVanityResponse {
    pub response: ResolveResult,
}

#[derive(Debug, Default, Deserialize)]
pub struct ResolveResult {
    #[serde(default)]
    pub steamid: Option<String>,
    /// 1 = success, 42 = no match.
    #[serde(default)]
    pub success: i32,
    #[serde(default)]
    pub message: Option<String>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn private_profile_payload_decodes_without_achievements() {
        // Captured from the live API: HTTP 403 plus this body.
        let raw = r#"{"playerstats":{"error":"Profile is not public","success":false}}"#;
        let decoded: PlayerAchievementsResponse = serde_json::from_str(raw).expect("decode");
        assert_eq!(
            decoded.playerstats.error.as_deref(),
            Some("Profile is not public")
        );
        assert!(!decoded.playerstats.success);
        assert!(decoded.playerstats.achievements.is_empty());
    }

    #[test]
    fn unlocked_achievement_decodes_with_unlock_time() {
        let raw = r#"{"playerstats":{"steamID":"76561197960287930","gameName":"Team Fortress 2",
            "success":true,"achievements":[
              {"apiname":"ACH_WIN_ONE_GAME","achieved":1,"unlocktime":1300000000,"name":"Winner","description":"Win a round"}
            ]}}"#;
        let decoded: PlayerAchievementsResponse = serde_json::from_str(raw).expect("decode");
        let achievement = decoded.playerstats.achievements.first().expect("one row");
        assert_eq!(achievement.api_name, "ACH_WIN_ONE_GAME");
        assert_eq!(achievement.unlocktime, 1_300_000_000);
        assert!(decoded.playerstats.success);
    }

    #[test]
    fn hidden_achievement_and_absolute_icons_decode() {
        let raw = r#"{"game":{"gameName":"Team Fortress 2","gameVersion":"1",
            "availableGameStats":{"achievements":[
              {"name":"ACH_SECRET","defaultvalue":0,"displayName":"","description":"",
               "hidden":1,"icon":"https://cdn.example/icon.jpg","icongray":"https://cdn.example/gray.jpg"}
            ]}}}"#;
        let decoded: SchemaResponse = serde_json::from_str(raw).expect("decode");
        let achievements = &decoded
            .game
            .available_game_stats
            .expect("stats")
            .achievements;
        assert_eq!(achievements[0].hidden, 1);
        assert_eq!(
            achievements[0].icon.as_deref(),
            Some("https://cdn.example/icon.jpg")
        );
    }

    #[test]
    fn percentage_decodes_from_number_and_string() {
        let numeric: GlobalPercentagesResponse = serde_json::from_str(
            r#"{"achievementpercentages":{"achievements":[{"name":"A","percent":12.5}]}}"#,
        )
        .expect("numeric");
        assert!(
            (numeric.achievementpercentages.achievements[0].percent - 12.5).abs() < f64::EPSILON
        );

        let textual: GlobalPercentagesResponse = serde_json::from_str(
            r#"{"achievementpercentages":{"achievements":[{"name":"B","percent":"0.4"}]}}"#,
        )
        .expect("string");
        assert!((textual.achievementpercentages.achievements[0].percent - 0.4).abs() < 1e-9);
    }

    #[test]
    fn empty_owned_games_response_means_not_visible() {
        let decoded: OwnedGamesResponse =
            serde_json::from_str(r#"{"response":{}}"#).expect("decode");
        assert!(
            decoded.response.game_count.is_none(),
            "an absent game_count means the library is not visible, not empty"
        );
        assert!(decoded.response.games.is_empty());
    }
}
