//! Commands describing the running application and its local storage.
//!
//! These exist so the shell can prove the full stack (webview -> IPC -> SQLite)
//! works before any Steam data is introduced. They are read-only.

use serde::Serialize;
use tauri::{AppHandle, State};
use tauri_plugin_opener::OpenerExt;

use crate::database::DatabaseHealth;
use crate::error::AppError;
use crate::state::AppState;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LogInfo {
    pub directory: String,
    pub files: Vec<String>,
}

/// Records a frontend failure in the same log file as native errors.
#[tauri::command]
pub fn log_frontend_error(message: String, stack: Option<String>) {
    tracing::error!(
        source = "frontend",
        stack = stack.unwrap_or_default(),
        "frontend error: {message}"
    );
}

#[tauri::command]
pub fn get_log_info() -> LogInfo {
    let directory = crate::log_directory();

    let mut files: Vec<String> = std::fs::read_dir(&directory)
        .map(|entries| {
            entries
                .flatten()
                .filter_map(|entry| entry.file_name().into_string().ok())
                .collect()
        })
        .unwrap_or_default();
    files.sort();

    LogInfo {
        directory: directory.display().to_string(),
        files,
    }
}

#[tauri::command]
pub fn open_log_folder(app: AppHandle) -> Result<(), AppError> {
    let directory = crate::log_directory();
    let _ = std::fs::create_dir_all(&directory);

    app.opener()
        .reveal_item_in_dir(directory)
        .map_err(|error| AppError::Internal(format!("could not open the log folder: {error}")))
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub name: String,
    pub version: String,
    pub tauri_version: String,
    pub sqlite_version: String,
    pub target: String,
    pub profile: String,
}

#[tauri::command]
pub fn app_info(state: State<'_, AppState>) -> Result<AppInfo, AppError> {
    Ok(AppInfo {
        name: "Seikai".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        tauri_version: tauri::VERSION.to_string(),
        sqlite_version: state.db.sqlite_version().to_string(),
        target: format!("{}-{}", std::env::consts::ARCH, std::env::consts::OS),
        profile: if cfg!(debug_assertions) {
            "development".to_string()
        } else {
            "release".to_string()
        },
    })
}

#[tauri::command]
pub fn database_health(state: State<'_, AppState>) -> Result<DatabaseHealth, AppError> {
    state.db.health()
}
