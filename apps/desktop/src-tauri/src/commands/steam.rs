//! Steam-facing IPC commands.
//!
//! Each command is thin: it validates arguments, delegates to `sync` or `repo`,
//! and returns a serialisable DTO. Secrets never appear in a response.

use serde::Serialize;
use tauri::State;

use crate::error::AppError;
use crate::repo::{self, Account, Achievement, Dashboard, GameSummary, LibraryGame};
use crate::state::AppState;
use crate::sync::{self, GameSync, LibrarySync};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AccountStatus {
    pub account: Option<Account>,
    /// Whether a Steam Web API key is present in Credential Manager.
    pub has_api_key: bool,
}

#[tauri::command]
pub async fn get_account(state: State<'_, AppState>) -> Result<AccountStatus, AppError> {
    let account = repo::active_account(&state.db)?;
    let has_api_key = crate::steam::credentials::load()?.is_some();
    Ok(AccountStatus {
        account,
        has_api_key,
    })
}

#[tauri::command]
pub async fn link_account(
    state: State<'_, AppState>,
    api_key: String,
    profile: String,
) -> Result<Account, AppError> {
    sync::link_account(&state.db, &api_key, &profile).await
}

#[tauri::command]
pub async fn unlink_account(state: State<'_, AppState>) -> Result<(), AppError> {
    crate::steam::credentials::delete()?;
    repo::wipe_account(&state.db)?;
    tracing::info!("account unlinked and local player data removed");
    Ok(())
}

#[tauri::command]
pub async fn sync_library(state: State<'_, AppState>) -> Result<LibrarySync, AppError> {
    sync::sync_library(&state.db).await
}

#[tauri::command]
pub async fn sync_game(state: State<'_, AppState>, appid: i64) -> Result<GameSync, AppError> {
    sync::sync_game(&state.db, appid).await
}

#[tauri::command]
pub async fn get_library(
    state: State<'_, AppState>,
    search: Option<String>,
    sort: Option<String>,
    filter: Option<String>,
) -> Result<Vec<LibraryGame>, AppError> {
    let Some(account) = repo::active_account(&state.db)? else {
        return Ok(Vec::new());
    };

    repo::library(
        &state.db,
        account.id,
        search.as_deref(),
        sort.as_deref().unwrap_or("recent"),
        filter.as_deref().unwrap_or("all"),
    )
}

#[tauri::command]
pub async fn get_game(
    state: State<'_, AppState>,
    appid: i64,
) -> Result<Option<GameSummary>, AppError> {
    let Some(account) = repo::active_account(&state.db)? else {
        return Ok(None);
    };
    repo::game_summary(&state.db, account.id, appid)
}

#[tauri::command]
pub async fn get_achievements(
    state: State<'_, AppState>,
    appid: i64,
) -> Result<Vec<Achievement>, AppError> {
    let Some(account) = repo::active_account(&state.db)? else {
        return Ok(Vec::new());
    };
    repo::achievements(&state.db, account.id, appid)
}

#[tauri::command]
pub async fn get_dashboard(state: State<'_, AppState>) -> Result<Option<Dashboard>, AppError> {
    let Some(account) = repo::active_account(&state.db)? else {
        return Ok(None);
    };
    repo::dashboard(&state.db, account.id).map(Some)
}
