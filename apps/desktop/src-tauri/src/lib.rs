//! Seikai desktop shell.
//!
//! All behaviour lives in this library crate so it can be unit tested without
//! launching a window; `main.rs` is only an entry point.

mod commands;
mod database;
mod error;
mod state;

use std::fs;

use tauri::Manager;
use tracing_subscriber::EnvFilter;

use crate::database::Database;
use crate::state::AppState;

pub fn run() {
    init_tracing();

    tauri::Builder::default()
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

            tracing::info!(
                path = %db_path.display(),
                schema_version,
                "local database ready"
            );

            app.manage(AppState::new(db));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::system::app_info,
            commands::system::database_health,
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
