//! Seikai desktop shell.
//!
//! All behaviour lives in this library crate so it can be unit tested without
//! launching a window; `main.rs` is only an entry point.

pub mod adapters;
mod commands;
pub mod database;
mod error;
pub mod repo;
mod state;
pub mod steam;
pub mod sync;
pub mod tracking;
mod tray;
pub mod update;

pub use database::Database;
pub use steam::{SteamClient, SteamError};

use std::fs;

use tauri::Manager;
use tracing_subscriber::EnvFilter;

use crate::state::AppState;

pub fn run() {
    init_tracing();

    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .setup(|app| {
            let data_dir = app
                .path()
                .app_data_dir()
                .map_err(|error| format!("could not resolve the app data directory: {error}"))?;

            fs::create_dir_all(&data_dir).map_err(|error| {
                format!(
                    "could not create the data directory {}: {error}",
                    data_dir.display()
                )
            })?;

            let db_path = data_dir.join("seikai.db");
            let db = Database::open(&db_path)
                .map_err(|error| format!("could not open {}: {error}", db_path.display()))?;
            let schema_version = db
                .migrate()
                .map_err(|error| format!("could not migrate the local database: {error}"))?;

            // A previous run may have been killed mid-session; close those rows
            // rather than showing a session that never ends.
            let closed = repo::close_orphan_sessions(&db, "app_closed")
                .map_err(|error| format!("could not recover sessions: {error}"))?;

            let pruned = repo::prune_history(&db)
                .map_err(|error| format!("could not apply the retention policy: {error}"))?;

            tracing::info!(
                path = %db_path.display(),
                schema_version,
                recovered_sessions = closed,
                pruned_api_log = pruned.api_log,
                pruned_session_events = pruned.session_events,
                pruned_snapshots = pruned.snapshots,
                "local database ready"
            );

            app.manage(AppState::new(db));
            tracking::spawn(app.handle().clone());
            commands::overlay::restore(app.handle());
            tray::create(app.handle())
                .map_err(|error| format!("could not create the tray icon: {error}"))?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::system::app_info,
            commands::system::database_health,
            commands::steam::get_account,
            commands::steam::link_account,
            commands::steam::unlink_account,
            commands::steam::sync_library,
            commands::steam::sync_game,
            commands::steam::get_library,
            commands::steam::get_game,
            commands::steam::get_achievements,
            commands::steam::get_dashboard,
            commands::tracking::get_tracking_state,
            commands::tracking::set_tracking_enabled,
            commands::tracking::set_poll_seconds,
            commands::tracking::set_notify_unlocks,
            commands::tracking::get_sessions,
            commands::tracking::get_history,
            commands::tracking::get_today_playtime,
            commands::insights::pin_achievement,
            commands::insights::unpin_achievement,
            commands::insights::list_pinned,
            commands::insights::set_manual_counter,
            commands::insights::set_achievement_note,
            commands::insights::get_statistics,
            commands::insights::get_activity,
            commands::insights::get_wishlist,
            commands::insights::add_to_wishlist,
            commands::insights::remove_from_wishlist,
            commands::overlay::get_overlay_visible,
            commands::overlay::set_overlay_visible,
            commands::adapters::get_adapter_status,
            commands::adapters::refresh_local_progress,
            commands::adapters::get_local_progress,
            commands::update::check_for_updates,
            commands::update::dismiss_update,
            commands::update::open_release_page,
            commands::update::get_autostart,
            commands::update::set_autostart,
            commands::data::export_data,
            commands::data::reveal_export,
        ])
        .run(tauri::generate_context!())
        .expect("failed to start the Seikai desktop runtime");
}

/// Logging is opt-in through `RUST_LOG`; the default keeps the console quiet
/// in development and avoids writing log files before the user asks for them.
fn init_tracing() {
    let filter = EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| EnvFilter::new("seikai_lib=info,warn"));

    let _ = tracing_subscriber::fmt()
        .with_env_filter(filter)
        .with_target(false)
        .try_init();
}
