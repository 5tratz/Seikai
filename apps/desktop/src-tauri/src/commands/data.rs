//! Local data export.

use std::fs;
use std::path::PathBuf;

use serde::Serialize;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_opener::OpenerExt;

use crate::error::AppError;
use crate::repo;
use crate::state::AppState;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportResult {
    pub path: String,
    pub bytes: u64,
    pub games: usize,
    pub achievements: usize,
    pub tracked: usize,
}

/// Writes a JSON snapshot to `Documents\Seikai\seikai-export-<date>.json`.
#[tauri::command]
pub fn export_data(app: AppHandle, state: State<'_, AppState>) -> Result<ExportResult, AppError> {
    let account = repo::active_account(&state.db)?
        .ok_or_else(|| AppError::Credentials("No Steam account is linked.".to_string()))?;

    let payload = repo::export_payload(&state.db, account.id, env!("CARGO_PKG_VERSION"))?;
    let stamp = repo::today_stamp(&state.db)?;

    let documents = app
        .path()
        .document_dir()
        .map_err(|error| AppError::Internal(format!("could not find Documents: {error}")))?;

    let directory = documents.join("Seikai");
    fs::create_dir_all(&directory)
        .map_err(|error| AppError::Io(std::io::Error::other(format!("{directory:?}: {error}"))))?;

    let path: PathBuf = directory.join(format!("seikai-export-{stamp}.json"));
    let json = serde_json::to_vec_pretty(&payload)
        .map_err(|error| AppError::Internal(format!("could not serialise the export: {error}")))?;

    fs::write(&path, &json)?;

    tracing::info!(path = %path.display(), bytes = json.len(), "data exported");

    Ok(ExportResult {
        path: path.display().to_string(),
        bytes: json.len() as u64,
        games: payload.games.len(),
        achievements: payload.achievements.len(),
        tracked: payload.tracked.len(),
    })
}

/// Shows the exported file in Explorer.
#[tauri::command]
pub fn reveal_export(app: AppHandle, path: String) -> Result<(), AppError> {
    app.opener()
        .reveal_item_in_dir(path)
        .map_err(|error| AppError::Internal(format!("could not open Explorer: {error}")))
}
