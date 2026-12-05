//! Live game detection and session tracking.
//!
//! Detection reads the app id Steam publishes for the running game, then keeps a
//! `game_session` row open for as long as it runs. While a session is open the
//! engine refreshes unlock state from Steam on a slow, quota-aware cadence and
//! emits typed events for the UI and for desktop notifications.

use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_notification::NotificationExt;
use winreg::RegKey;
use winreg::enums::HKEY_CURRENT_USER;

use crate::repo;
use crate::state::AppState;
use crate::steam::{SteamClient, SteamError, credentials};
use crate::sync;

pub const SETTING_ENABLED: &str = "tracking.enabled";
pub const SETTING_POLL_SECONDS: &str = "tracking.poll_seconds";
pub const SETTING_NOTIFY_UNLOCKS: &str = "notifications.unlocks";
pub const DEFAULT_POLL_SECONDS: i64 = 120;

/// How often the registry is inspected. Cheap, but there is no reason to spin.
const DETECT_INTERVAL_SECS: u64 = 5;

/// Reads the app id of the game Steam currently has running.
///
/// `HKCU\Software\Valve\Steam\RunningAppID` is not a documented Steamworks
/// interface; when the value is missing, zero, or unreadable this returns `None`
/// rather than guessing.
pub fn running_app_id() -> Option<i64> {
    let current_user = RegKey::predef(HKEY_CURRENT_USER);
    let steam = current_user.open_subkey("Software\\Valve\\Steam").ok()?;
    let value: u32 = steam.get_value("RunningAppID").ok()?;
    if value == 0 {
        None
    } else {
        Some(i64::from(value))
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CurrentGame {
    pub appid: i64,
    pub name: String,
    pub started_at: i64,
    pub session_id: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrackingState {
    pub enabled: bool,
    pub poll_seconds: i64,
    pub notify_unlocks: bool,
    pub current: Option<CurrentGame>,
}

pub fn read_state(app: &AppHandle) -> TrackingState {
    let state = app.state::<AppState>();
    let db = &state.db;

    let enabled = repo::setting_bool(db, SETTING_ENABLED, true).unwrap_or(true);
    let poll_seconds = repo::setting_i64(db, SETTING_POLL_SECONDS, DEFAULT_POLL_SECONDS)
        .unwrap_or(DEFAULT_POLL_SECONDS);
    let notify_unlocks = repo::setting_bool(db, SETTING_NOTIFY_UNLOCKS, true).unwrap_or(true);

    let current = repo::active_account(db).ok().flatten().and_then(|account| {
        repo::open_session_record(db, account.id)
            .ok()
            .flatten()
            .map(|session| CurrentGame {
                appid: session.appid,
                name: session.game_name,
                started_at: session.started_at,
                session_id: session.id,
            })
    });

    TrackingState {
        enabled,
        poll_seconds,
        notify_unlocks,
        current,
    }
}

fn notify(app: &AppHandle, appid: i64, unlocked: &[String]) {
    let state = app.state::<AppState>();
    if !repo::setting_bool(&state.db, SETTING_NOTIFY_UNLOCKS, true).unwrap_or(true) {
        return;
    }
    if unlocked.is_empty() {
        return;
    }

    let game = repo::game_name(&state.db, appid).unwrap_or_else(|| format!("App {appid}"));
    let names = repo::achievement_names(&state.db, appid, unlocked).unwrap_or_default();

    let body = if names.is_empty() {
        format!("{appid} · {game}")
    } else if names.len() == 1 {
        format!("{} · {game}", names[0])
    } else {
        format!("{} and {} more · {game}", names[0], names.len() - 1)
    };

    let _ = app
        .notification()
        .builder()
        .title("Achievement unlocked")
        .body(body)
        .show();
}

/// Starts the detection loop. Safe to call once during setup.
pub fn spawn(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        run(app).await;
    });
}

/// Makes sure the running game has an achievement list and icons.
///
/// Runs in the background when a session starts, so a game opened for the first
/// time is imported without the user pressing anything, and a list older than a
/// week is refreshed in case the game added or retired achievements.
fn ensure_achievements(app: &AppHandle, appid: i64) {
    let handle = app.clone();

    tauri::async_runtime::spawn(async move {
        let state = handle.state::<AppState>();

        if !repo::achievements_need_sync(&state.db, appid).unwrap_or(false) {
            return;
        }

        match crate::sync::sync_game(&state.db, appid).await {
            Ok(result) => {
                tracing::info!(
                    appid,
                    total = result.schema_achievements,
                    "achievement list refreshed on launch"
                );
                let _ = handle.emit("tracking://achievements-refreshed", appid);
            }
            Err(error) => {
                tracing::warn!(%error, appid, "background achievement refresh failed");
            }
        }
    });
}

async fn run(app: AppHandle) {
    let mut active: Option<CurrentGame> = None;
    let mut last_poll_at: i64 = 0;

    loop {
        tokio::time::sleep(Duration::from_secs(DETECT_INTERVAL_SECS)).await;

        let now = repo::now_unix();

        let (enabled, poll_seconds, account, running) = {
            let state = app.state::<AppState>();
            let db = &state.db;
            let enabled = repo::setting_bool(db, SETTING_ENABLED, true).unwrap_or(true);
            let poll_seconds = repo::setting_i64(db, SETTING_POLL_SECONDS, DEFAULT_POLL_SECONDS)
                .unwrap_or(DEFAULT_POLL_SECONDS)
                .clamp(30, 3600);
            let account = repo::active_account(db).ok().flatten();
            let running = if enabled { running_app_id() } else { None };
            (enabled, poll_seconds, account, running)
        };

        let Some(account) = account else {
            // No account: make sure a stale session cannot stay open.
            if let Some(current) = active.take() {
                let state = app.state::<AppState>();
                let _ =
                    repo::close_session(&state.db, current.session_id, current.appid, "app_closed");
            }
            continue;
        };

        if !enabled {
            if let Some(current) = active.take() {
                let state = app.state::<AppState>();
                let _ =
                    repo::close_session(&state.db, current.session_id, current.appid, "app_closed");
                let _ = app.emit("tracking://state", read_state(&app));
            }
            continue;
        }

        // --- session transitions -------------------------------------------
        let next = {
            let state = app.state::<AppState>();
            let db = &state.db;

            match (active.as_ref().map(|current| current.appid), running) {
                (None, None) => None,

                (None, Some(appid)) => {
                    match repo::open_session(db, account.id, appid, "steam_registry") {
                        Ok(session_id) => {
                            let name = repo::game_name(db, appid)
                                .unwrap_or_else(|| format!("App {appid}"));
                            let current = CurrentGame {
                                appid,
                                name,
                                started_at: now,
                                session_id,
                            };
                            last_poll_at = 0;
                            let _ = app.emit("tracking://session-started", &current);
                            ensure_achievements(&app, appid);
                            Some(current)
                        }
                        Err(error) => {
                            tracing::warn!(%error, "could not open a game session");
                            None
                        }
                    }
                }

                (Some(current_appid), Some(appid)) if current_appid != appid => {
                    if let Some(previous) = active.take() {
                        let _ = repo::close_session(
                            db,
                            previous.session_id,
                            previous.appid,
                            "replaced",
                        );
                        let _ = app.emit("tracking://session-ended", &previous);
                    }
                    match repo::open_session(db, account.id, appid, "steam_registry") {
                        Ok(session_id) => {
                            let name = repo::game_name(db, appid)
                                .unwrap_or_else(|| format!("App {appid}"));
                            let current = CurrentGame {
                                appid,
                                name,
                                started_at: now,
                                session_id,
                            };
                            last_poll_at = 0;
                            let _ = app.emit("tracking://session-started", &current);
                            ensure_achievements(&app, appid);
                            Some(current)
                        }
                        Err(error) => {
                            tracing::warn!(%error, "could not replace the game session");
                            None
                        }
                    }
                }

                (Some(current_appid), None) => {
                    if let Some(previous) = active.take() {
                        let _ =
                            repo::close_session(db, previous.session_id, previous.appid, "exited");
                        tracing::info!(appid = current_appid, "session closed");
                        let _ = app.emit("tracking://session-ended", &previous);
                    }
                    None
                }

                (Some(_), Some(_)) => active.clone(),
            }
        };

        active = next;
        let _ = app.emit("tracking://state", read_state(&app));

        // --- achievement polling -------------------------------------------
        let Some(current) = active.clone() else {
            continue;
        };

        if now - last_poll_at < poll_seconds {
            continue;
        }
        last_poll_at = now;

        let Some(key) = credentials::load().ok().flatten() else {
            continue;
        };
        let Ok(client) = SteamClient::new(key) else {
            continue;
        };

        match sync::fetch_player_achievements(&client, &account.steamid64, current.appid).await {
            Ok(achievements) => {
                let state = app.state::<AppState>();
                match repo::replace_player_achievements(
                    &state.db,
                    account.id,
                    current.appid,
                    &achievements,
                ) {
                    Ok(result) if !result.newly_unlocked.is_empty() => {
                        tracing::info!(
                            appid = current.appid,
                            count = result.newly_unlocked.len(),
                            "new unlocks observed"
                        );
                        notify(&app, current.appid, &result.newly_unlocked);
                        let _ = app.emit(
                            "tracking://unlock",
                            serde_json::json!({
                                "appid": current.appid,
                                "apiNames": result.newly_unlocked,
                                "observedAt": repo::now_unix(),
                            }),
                        );
                    }
                    Ok(_) => {}
                    Err(error) => tracing::warn!(%error, "could not store unlock state"),
                }
            }
            Err(SteamError::ProfileNotPublic(_)) => {
                // Normal state for a private profile; the UI explains it on the
                // game page. Nothing useful to repeat every poll.
            }
            Err(error) => {
                tracing::warn!(%error, appid = current.appid, "achievement poll failed");
                let _ = app.emit(
                    "tracking://engine-error",
                    serde_json::json!({
                        "code": error.code(),
                        "message": error.to_string(),
                        "retryable": true,
                    }),
                );
            }
        }
    }
}
