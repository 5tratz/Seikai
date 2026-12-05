//! Commands describing the running application and its local storage.
//!
//! These exist so the shell can prove the full stack (webview -> IPC -> SQLite)
//! works before any Steam data is introduced. They are read-only.

use serde::Serialize;
use tauri::State;

use crate::database::DatabaseHealth;
use crate::error::AppError;
use crate::state::AppState;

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
