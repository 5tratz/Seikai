//! End-to-end pipeline test: real Steam data, real SQLite, no GUI.
//!
//! Ignored by default (needs network and a key):
//!
//! ```powershell
//! cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml --test live_pipeline -- --ignored
//! ```
//!
//! It uses a public Valve account whose game details are private, which is the
//! most important real-world case: the schema and rarity must still be cached,
//! unlock state must be absent, and nothing may be invented.

use std::path::{Path, PathBuf};

use seikai_lib::steam::models::OwnedGame;
use seikai_lib::{Database, SteamClient, repo, sync};

const PUBLIC_STEAMID: &str = "76561197960287930";
const APPID: i64 = 440;

fn api_key() -> Option<String> {
    if let Ok(key) = std::env::var("STEAM_WEB_API_KEY")
        && !key.trim().is_empty()
    {
        return Some(key.trim().to_string());
    }

    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("..")
        .join("..")
        .join(".env.local");

    std::fs::read_to_string(path)
        .ok()?
        .lines()
        .find_map(|line| line.strip_prefix("STEAM_WEB_API_KEY="))
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
}

fn temp_database(name: &str) -> (Database, PathBuf) {
    // Tests run in parallel, so each one needs its own directory.
    let directory = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("target")
        .join("test-tmp")
        .join(format!("pipeline-{}-{name}", std::process::id()));
    std::fs::create_dir_all(&directory).expect("create temp dir");
    let path = directory.join("seikai.db");
    let _ = std::fs::remove_file(&path);

    let database = Database::open(&path).expect("open database");
    database.migrate().expect("migrate");
    (database, directory)
}

fn seed_owned_game() -> OwnedGame {
    OwnedGame {
        appid: APPID,
        name: Some("Team Fortress 2".to_string()),
        playtime_forever: 120,
        playtime_2weeks: None,
        img_icon_url: None,
        img_logo_url: None,
        has_community_visible_stats: true,
        rtime_last_played: Some(1_700_000_000),
        playtime_windows_foreground: None,
        playtime_disconnected: None,
    }
}

#[tokio::test]
#[ignore = "requires network access and a real Steam Web API key"]
async fn private_profile_still_caches_schema_and_reports_no_unlocks() {
    let Some(key) = api_key() else {
        eprintln!("skipping: no STEAM_WEB_API_KEY available");
        return;
    };

    let (db, directory) = temp_database("game");
    let account =
        repo::upsert_account(&db, PUBLIC_STEAMID, "Valve", None, None, 3).expect("account row");

    // Exactly what a library sync would have written.
    repo::replace_library(&db, account.id, &[seed_owned_game()]).expect("seed library");

    let client = SteamClient::new(key).expect("client");
    let result = sync::sync_game_with(&db, &client, &account, APPID)
        .await
        .expect("game sync");

    assert!(
        result.schema_achievements > 0,
        "definitions must be cached even when unlock state is unreadable"
    );
    assert!(result.rarity_entries > 0, "global rarity must be cached");
    assert!(
        result.privacy_error.is_some(),
        "a private profile must be reported, not silently treated as zero unlocks"
    );
    assert!(
        result.unlock_state.is_none(),
        "no unlock state may be recorded for a private profile"
    );

    let achievements = repo::achievements(&db, account.id, APPID).expect("read achievements");
    assert!(!achievements.is_empty());
    assert!(
        achievements
            .iter()
            .all(|achievement| !achievement.is_unlocked),
        "nothing may be fabricated as unlocked"
    );
    assert!(
        achievements
            .iter()
            .filter(|achievement| achievement.global_percent.is_some())
            .count()
            > achievements.len() / 2,
        "most achievements should carry a global percentage"
    );
    assert!(
        achievements
            .iter()
            .any(|achievement| achievement.rarity.is_some()),
        "rarity buckets should be derived"
    );

    let game = repo::game_summary(&db, account.id, APPID)
        .expect("game summary")
        .expect("game exists");
    assert_eq!(
        game.game.achievement_total,
        Some(result.schema_achievements as i64)
    );
    assert_eq!(game.game.completion_percent, Some(0.0));
    assert_eq!(game.game.playtime_minutes, 120);

    let dashboard = repo::dashboard(&db, account.id).expect("dashboard");
    assert_eq!(dashboard.games_owned, 1);
    assert_eq!(dashboard.achievements_unlocked, 0);
    assert_eq!(dashboard.completion_percent, Some(0.0));

    // Re-running must be idempotent: no duplicated definitions or events.
    let again = sync::sync_game_with(&db, &client, &account, APPID)
        .await
        .expect("second sync");
    assert_eq!(again.schema_achievements, result.schema_achievements);

    let after = repo::achievements(&db, account.id, APPID).expect("read achievements again");
    assert_eq!(after.len(), achievements.len(), "no duplicate definitions");

    std::fs::remove_dir_all(directory).ok();
}

#[tokio::test]
#[ignore = "requires network access and a real Steam Web API key"]
async fn library_sync_reports_privacy_instead_of_an_empty_library() {
    let Some(key) = api_key() else {
        eprintln!("skipping: no STEAM_WEB_API_KEY available");
        return;
    };

    let (db, directory) = temp_database("library");
    let account =
        repo::upsert_account(&db, PUBLIC_STEAMID, "Valve", None, None, 3).expect("account");
    let client = SteamClient::new(key).expect("client");

    let outcome = sync::sync_library_with(&db, &client, &account).await;

    match outcome {
        Err(error) => {
            let text = error.to_string().to_lowercase();
            assert!(
                text.contains("public") || text.contains("game details"),
                "expected a privacy explanation, got: {error}"
            );
        }
        // If Valve ever publishes that account's library, sync must still work.
        Ok(summary) => assert!(summary.games > 0),
    }

    std::fs::remove_dir_all(directory).ok();
}
