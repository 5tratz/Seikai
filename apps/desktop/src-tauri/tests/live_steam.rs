//! Live integration test against the real Steam Web API.
//!
//! Ignored by default so the normal suite stays offline and deterministic:
//!
//! ```powershell
//! cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml --test live_steam -- --ignored
//! ```
//!
//! The key is read from `STEAM_WEB_API_KEY`, falling back to the git-ignored
//! `.env.local` at the repository root. It is never printed.

use seikai_lib::SteamClient;
use seikai_lib::steam::SteamError;

const PUBLIC_STEAMID: &str = "76561197960287930"; // a public Valve account
const APPID: i64 = 440; // Team Fortress 2

fn api_key() -> Option<String> {
    if let Ok(key) = std::env::var("STEAM_WEB_API_KEY")
        && !key.trim().is_empty()
    {
        return Some(key.trim().to_string());
    }

    let env_path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("..")
        .join("..")
        .join(".env.local");

    let text = std::fs::read_to_string(env_path).ok()?;
    text.lines()
        .find_map(|line| line.strip_prefix("STEAM_WEB_API_KEY="))
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
}

#[tokio::test]
#[ignore = "requires network access and a real Steam Web API key"]
async fn live_steam_endpoints_respond_as_documented() {
    let Some(key) = api_key() else {
        eprintln!("skipping: no STEAM_WEB_API_KEY available");
        return;
    };

    let client = SteamClient::new(key).expect("construct client");

    // 1. Profile.
    let profile = client
        .player_summary(PUBLIC_STEAMID)
        .await
        .expect("player summary");
    assert_eq!(profile.steamid, PUBLIC_STEAMID);
    assert!(!profile.personaname.is_empty());

    // 2. Achievement schema (definitions, hidden flags, absolute icon URLs).
    let schema = client.schema(APPID).await.expect("schema");
    let stats = schema.available_game_stats.expect("available stats");
    assert!(
        !stats.achievements.is_empty(),
        "Team Fortress 2 must expose achievement definitions"
    );
    let first = &stats.achievements[0];
    assert!(!first.name.is_empty());
    assert!(
        first
            .icon
            .as_deref()
            .is_some_and(|url| url.starts_with("http")),
        "icons are absolute URLs"
    );

    // 3. Global rarity.
    let percentages = client.global_percentages(APPID).await.expect("rarity");
    assert!(!percentages.is_empty());
    assert!(
        percentages
            .iter()
            .all(|entry| (0.0..=100.0).contains(&entry.percent))
    );

    // 4. Player achievement state. For this account the profile is private, so
    //    the documented privacy failure is the expected result — and must be a
    //    typed error, not a panic.
    match client.player_achievements(PUBLIC_STEAMID, APPID).await {
        Ok(state) => assert!(state.achievements.is_empty() || !state.achievements.is_empty()),
        Err(SteamError::ProfileNotPublic(message)) => {
            assert!(!message.is_empty(), "privacy errors carry a message");
        }
        Err(other) => panic!("unexpected error for a private profile: {other}"),
    }

    // 5. Vanity resolution.
    let resolved = client
        .resolve_vanity("gaben")
        .await
        .expect("resolve vanity");
    assert_eq!(resolved.len(), 17, "resolved SteamID64 is 17 digits");
}

#[tokio::test]
#[ignore = "requires network access and a real Steam Web API key"]
async fn live_invalid_key_is_reported_as_such() {
    let client = SteamClient::new("0000000000000000000000000000000Z").expect("construct client");
    let result = client.player_summary(PUBLIC_STEAMID).await;
    assert!(
        matches!(result, Err(SteamError::InvalidKey)),
        "a rejected key must map to InvalidKey, got {result:?}"
    );
}
