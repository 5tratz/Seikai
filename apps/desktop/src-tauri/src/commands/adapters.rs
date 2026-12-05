//! Game adapter IPC: what data a game exposes, and reading it on demand.

use serde::Serialize;
use tauri::State;

use crate::adapters::{self, AdapterStatus};
use crate::error::AppError;
use crate::repo::{self, LocalProgress};
use crate::state::AppState;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalRefresh {
    pub samples: usize,
    pub status: AdapterStatus,
}

#[tauri::command]
pub fn get_adapter_status(appid: i64) -> Option<AdapterStatus> {
    adapters::for_appid(appid).map(|adapter| adapter.status())
}

#[tauri::command]
pub fn refresh_local_progress(
    state: State<'_, AppState>,
    appid: i64,
) -> Result<LocalRefresh, AppError> {
    let adapter = adapters::for_appid(appid).ok_or_else(|| {
        AppError::Internal("no local adapter is implemented for this game yet".to_string())
    })?;

    let account = repo::active_account(&state.db)?
        .ok_or_else(|| AppError::Credentials("No Steam account is linked.".to_string()))?;

    let samples = adapter.read()?;
    let count = repo::replace_local_progress(&state.db, account.id, appid, &samples)?;

    tracing::info!(
        adapter = adapter.id(),
        appid,
        samples = count,
        "local save progress read"
    );

    Ok(LocalRefresh {
        samples: count,
        status: adapter.status(),
    })
}

#[tauri::command]
pub fn get_local_progress(
    state: State<'_, AppState>,
    appid: i64,
) -> Result<Vec<LocalProgress>, AppError> {
    let Some(account) = repo::active_account(&state.db)? else {
        return Ok(Vec::new());
    };
    repo::local_progress(&state.db, account.id, appid)
}
