use serde::Serialize;

/// Failure modes of the Steam Web API that the UI must treat as normal states.
///
/// Steam answers a private profile with **HTTP 403 and a JSON body**
/// (`playerstats.error`), and a game without stats with **HTTP 400**. Neither is
/// an exception in the product sense: both are things a user can see and fix.
#[derive(Debug, thiserror::Error)]
pub enum SteamError {
    #[error("the Steam Web API key was rejected by Valve (HTTP 403). Check the key and try again.")]
    InvalidKey,

    #[error("{0}")]
    ProfileNotPublic(String),

    #[error("this game does not publish player statistics")]
    NoStats,

    #[error("Steam is rate limiting requests. Seikai will retry later.")]
    RateLimited,

    #[error("could not reach Steam: {0}")]
    Network(String),

    #[error("Steam returned an unexpected response: {0}")]
    Decode(String),

    #[error("{0}")]
    NotFound(String),
}

impl SteamError {
    pub fn code(&self) -> &'static str {
        match self {
            SteamError::InvalidKey => "steam_invalid_key",
            SteamError::ProfileNotPublic(_) => "steam_profile_private",
            SteamError::NoStats => "steam_no_stats",
            SteamError::RateLimited => "steam_rate_limited",
            SteamError::Network(_) => "steam_network",
            SteamError::Decode(_) => "steam_decode",
            SteamError::NotFound(_) => "steam_not_found",
        }
    }
}

impl Serialize for SteamError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        use serde::ser::SerializeStruct;
        let mut state = serializer.serialize_struct("SteamError", 2)?;
        state.serialize_field("code", self.code())?;
        state.serialize_field("message", &self.to_string())?;
        state.end()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn errors_serialise_with_stable_codes() {
        let json = serde_json::to_string(&SteamError::ProfileNotPublic(
            "Profile is not public".to_string(),
        ))
        .expect("serialise");
        assert!(json.contains("\"code\":\"steam_profile_private\""));
        assert!(json.contains("Profile is not public"));
    }
}
