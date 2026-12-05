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
use tracing_subscriber::layer::SubscriberExt;
use tracing_subscriber::util::SubscriberInitExt;

use crate::state::AppState;

pub fn run() {
    install_panic_hook();
    init_tracing();

    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    commands::overlay::handle_shortcut(app, event.state());
                })
                .build(),
        )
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

            // Heal placeholder names left by an earlier sync, in the background.
            {
                let handle = app.handle().clone();
                tauri::async_runtime::spawn(async move {
                    let state = handle.state::<AppState>();
                    let linked = repo::active_account(&state.db).ok().flatten().is_some();

                    if !linked {
                        return;
                    }

                    match sync::repair_cached_names(&state.db).await {
                        Ok(0) => {}
                        Ok(repaired) => tracing::info!(repaired, "game names repaired"),
                        Err(error) => tracing::debug!(%error, "startup name repair skipped"),
                    }
                });
            }

            // Restore the overlay hotkey; a failure here is not fatal.
            {
                let state = app.state::<AppState>();
                let shortcut = repo::setting_get(&state.db, commands::overlay::SETTING_SHORTCUT)
                    .ok()
                    .flatten()
                    .unwrap_or_else(|| commands::overlay::DEFAULT_SHORTCUT.to_string());
                if let Err(error) = commands::overlay::register_shortcut(app.handle(), &shortcut) {
                    tracing::warn!(%error, "overlay hotkey could not be registered");
                }
            }

            tray::create(app.handle())
                .map_err(|error| format!("could not create the tray icon: {error}"))?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::system::app_info,
            commands::system::database_health,
            commands::system::log_frontend_error,
            commands::system::get_log_info,
            commands::system::open_log_folder,
            commands::steam::get_account,
            commands::steam::link_account,
            commands::steam::unlink_account,
            commands::steam::sync_library,
            commands::steam::sync_game,
            commands::steam::get_library,
            commands::steam::get_game,
            commands::steam::get_achievements,
            commands::steam::get_dashboard,
            commands::steam::open_store_page,
            commands::steam::open_profile_page,
            commands::steam::open_game_site,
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
            commands::overlay::get_overlay_prefs,
            commands::overlay::set_overlay_opacity,
            commands::overlay::set_overlay_shortcut,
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

/// Log files live beside the database so users can find them in one place.
pub(crate) fn log_directory() -> std::path::PathBuf {
    let base = std::env::var_os("APPDATA")
        .map(std::path::PathBuf::from)
        .unwrap_or_else(std::env::temp_dir);

    base.join("app.seikai.companion").join("logs")
}

/// Logging goes to stderr and to a daily-rolling file. `RUST_LOG` can raise the
/// level while debugging; the default keeps normal runs quiet.
fn init_tracing() {
    let directory = log_directory();
    let _ = fs::create_dir_all(&directory);

    let filter = EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| EnvFilter::new("seikai_lib=info,warn"));

    let file_appender = tracing_appender::rolling::daily(&directory, "seikai.log");
    let (file_writer, guard) = tracing_appender::non_blocking(file_appender);

    // The guard flushes on drop; the process owns it for its whole lifetime.
    std::mem::forget(guard);

    let _ = tracing_subscriber::registry()
        .with(filter)
        .with(
            tracing_subscriber::fmt::layer()
                .with_target(false)
                .with_ansi(false)
                .with_writer(file_writer),
        )
        .with(
            tracing_subscriber::fmt::layer()
                .with_target(false)
                .with_writer(std::io::stderr),
        )
        .try_init();

    tracing::info!(
        version = update::current_version(),
        log_dir = %directory.display(),
        "Seikai starting"
    );
}

/// A panic is a crash: write it, with a backtrace, before the process unwinds.
fn install_panic_hook() {
    std::panic::set_hook(Box::new(|info| {
        let message = info
            .payload()
            .downcast_ref::<&str>()
            .map(|value| (*value).to_string())
            .or_else(|| info.payload().downcast_ref::<String>().cloned())
            .unwrap_or_else(|| "unknown panic".to_string());

        let location = info
            .location()
            .map(|location| {
                format!(
                    "{}:{}:{}",
                    location.file(),
                    location.line(),
                    location.column()
                )
            })
            .unwrap_or_else(|| "unknown location".to_string());

        let backtrace = std::backtrace::Backtrace::force_capture();

        tracing::error!(
            target: "seikai::panic",
            location = %location,
            "panic: {message}\n{backtrace}"
        );

        eprintln!("Seikai crashed at {location}: {message}");
    }));
}
