use reqwest::{Client, StatusCode, Url};
use serde::de::DeserializeOwned;

use crate::steam::error::SteamError;
use crate::steam::models::{
    GlobalAchievement, GlobalPercentagesResponse, OwnedGames, OwnedGamesResponse,
    PlayerAchievements, PlayerAchievementsResponse, PlayerSummariesResponse, PlayerSummary,
    ResolveVanityResponse, SchemaGame, SchemaResponse,
};

const BASE: &str = "https://api.steampowered.com";

/// Typed, privacy-aware client for the six Steam Web API methods Seikai uses.
///
/// Every call costs budget from the key's 100,000/day allowance, so callers must
/// prefer the local cache; this type deliberately does no caching of its own.
pub struct SteamClient {
    http: Client,
    key: String,
}

impl SteamClient {
    pub fn new(key: impl Into<String>) -> Result<Self, SteamError> {
        let http = Client::builder()
            .user_agent(concat!("Seikai/", env!("CARGO_PKG_VERSION")))
            .timeout(std::time::Duration::from_secs(30))
            .build()
            .map_err(|error| SteamError::Network(error.to_string()))?;

        Ok(Self {
            http,
            key: key.into(),
        })
    }

    async fn request<T: DeserializeOwned>(
        &self,
        path: &str,
        params: &[(&str, String)],
    ) -> Result<T, SteamError> {
        let mut url = Url::parse(&format!("{BASE}{path}"))
            .map_err(|error| SteamError::Decode(error.to_string()))?;

        {
            let mut query = url.query_pairs_mut();
            query.append_pair("key", &self.key);
            query.append_pair("format", "json");
            for (name, value) in params {
                query.append_pair(name, value);
            }
        }

        let response = self
            .http
            .get(url)
            .send()
            .await
            .map_err(|error| SteamError::Network(error.to_string()))?;

        let status = response.status();
        let body = response
            .text()
            .await
            .map_err(|error| SteamError::Network(error.to_string()))?;

        if status == StatusCode::TOO_MANY_REQUESTS {
            return Err(SteamError::RateLimited);
        }

        if status.is_success() {
            return serde_json::from_str(&body).map_err(|error| {
                SteamError::Decode(format!("{error} (HTTP {status}, {} bytes)", body.len()))
            });
        }

        // A private profile answers 403 with a JSON body; a bad key answers 403
        // with plain text. Distinguish by payload, never by status alone.
        if status == StatusCode::FORBIDDEN {
            if let Some(message) = playerstats_error(&body) {
                return Err(classify(&message));
            }
            return Err(SteamError::InvalidKey);
        }

        if status == StatusCode::BAD_REQUEST {
            return Err(SteamError::NoStats);
        }

        if status == StatusCode::NOT_FOUND {
            return Err(SteamError::NotFound(
                "Steam does not know that app or profile".to_string(),
            ));
        }

        Err(SteamError::Decode(format!(
            "unexpected HTTP {status}: {}",
            body.chars().take(200).collect::<String>()
        )))
    }

    pub async fn player_summary(&self, steamid64: &str) -> Result<PlayerSummary, SteamError> {
        let response: PlayerSummariesResponse = self
            .request(
                "/ISteamUser/GetPlayerSummaries/v2/",
                &[("steamids", steamid64.to_string())],
            )
            .await?;

        response.response.players.into_iter().next().ok_or_else(|| {
            SteamError::NotFound("that Steam profile could not be found".to_string())
        })
    }

    pub async fn owned_games(&self, steamid64: &str) -> Result<OwnedGames, SteamError> {
        let response: OwnedGamesResponse = self
            .request(
                "/IPlayerService/GetOwnedGames/v1/",
                &[
                    ("steamid", steamid64.to_string()),
                    ("include_appinfo", "1".to_string()),
                    ("include_played_free_games", "1".to_string()),
                ],
            )
            .await?;

        // The API returns an empty `response` object when game details are not
        // visible. That is a privacy state, not an empty library.
        if response.response.game_count.is_none() && response.response.games.is_empty() {
            return Err(SteamError::ProfileNotPublic(
                "Steam did not return a game list. Set Profile > Edit Profile > Privacy > \
                 Game details to Public, then try again."
                    .to_string(),
            ));
        }

        Ok(response.response)
    }

    pub async fn schema(&self, appid: i64) -> Result<SchemaGame, SteamError> {
        let response: SchemaResponse = self
            .request(
                "/ISteamUserStats/GetSchemaForGame/v2/",
                &[("appid", appid.to_string()), ("l", "english".to_string())],
            )
            .await?;
        Ok(response.game)
    }

    pub async fn player_achievements(
        &self,
        steamid64: &str,
        appid: i64,
    ) -> Result<PlayerAchievements, SteamError> {
        let response: PlayerAchievementsResponse = self
            .request(
                "/ISteamUserStats/GetPlayerAchievements/v1/",
                &[
                    ("steamid", steamid64.to_string()),
                    ("appid", appid.to_string()),
                    ("l", "english".to_string()),
                ],
            )
            .await?;

        let PlayerAchievementsResponse { playerstats } = response;

        if let Some(message) = playerstats.error.as_deref() {
            return Err(classify(message));
        }

        Ok(playerstats)
    }

    pub async fn global_percentages(
        &self,
        appid: i64,
    ) -> Result<Vec<GlobalAchievement>, SteamError> {
        let response: GlobalPercentagesResponse = self
            .request(
                "/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/",
                &[("gameid", appid.to_string())],
            )
            .await?;
        Ok(response.achievementpercentages.achievements)
    }

    pub async fn resolve_vanity(&self, vanity: &str) -> Result<String, SteamError> {
        let response: ResolveVanityResponse = self
            .request(
                "/ISteamUser/ResolveVanityURL/v1/",
                &[
                    ("vanityurl", vanity.to_string()),
                    ("url_type", "1".to_string()),
                ],
            )
            .await?;

        match (response.response.success, response.response.steamid) {
            (1, Some(steamid)) => Ok(steamid),
            _ => Err(SteamError::NotFound(format!(
                "no Steam profile matches '{vanity}'"
            ))),
        }
    }

    /// Looks up a game's store title.
    ///
    /// Delisted games often carry the placeholder name "ValveTestApp<id>" in the
    /// owned-games response, while the store endpoint still knows the real title.
    /// This endpoint needs no API key and does not count against the Web API quota.
    pub async fn store_app_name(&self, appid: i64) -> Result<Option<String>, SteamError> {
        let url = Url::parse(&format!(
            "https://store.steampowered.com/api/appdetails?appids={appid}&cc=us&l=english"
        ))
        .map_err(|error| SteamError::Decode(error.to_string()))?;

        let response = self
            .http
            .get(url)
            .send()
            .await
            .map_err(|error| SteamError::Network(error.to_string()))?;

        if !response.status().is_success() {
            return Ok(None);
        }

        let body: serde_json::Value = response
            .json()
            .await
            .map_err(|error| SteamError::Decode(error.to_string()))?;

        Ok(body
            .get(appid.to_string())
            .and_then(|entry| entry.get("data"))
            .and_then(|data| data.get("name"))
            .and_then(|name| name.as_str())
            .map(|name| name.trim().to_string())
            .filter(|name| !name.is_empty()))
    }
}

fn playerstats_error(body: &str) -> Option<String> {
    let value: serde_json::Value = serde_json::from_str(body).ok()?;
    value
        .get("playerstats")?
        .get("error")?
        .as_str()
        .map(str::to_owned)
}

fn classify(message: &str) -> SteamError {
    let lowered = message.to_lowercase();
    if lowered.contains("no stats") || lowered.contains("has no stats") {
        SteamError::NoStats
    } else {
        SteamError::ProfileNotPublic(message.to_string())
    }
}

#[cfg(test)]
mod name_tests {
    use crate::repo::is_placeholder_name;

    #[test]
    fn detects_steam_placeholders() {
        assert!(is_placeholder_name("ValveTestApp34220"));
        assert!(is_placeholder_name("   "));
        assert!(!is_placeholder_name("Football Manager 2024"));
        assert!(!is_placeholder_name("App 2252570"));
    }
}
