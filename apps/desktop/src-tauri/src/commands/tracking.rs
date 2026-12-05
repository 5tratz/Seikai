//! Live tracking IPC: state, preferences, sessions and history.

use tauri::{AppHandle, State};

use crate::error::AppError;
use crate::repo::{self, HistoryEntry, SessionRecord};
use crate::state::AppState;
use crate::tracking::{self, TrackingState};

#[tauri::command]
pub fn get_tracking_state(app: AppHandle) -> TrackingState {
    tracking::read_state(&app)
}

#[tauri::command]
pub fn set_tracking_enabled(
    app: AppHandle,
    state: State<'_, AppState>,
    enabled: bool,
) -> Result<TrackingState, AppError> {
    repo::setting_set(
        &state.db,
        tracking::SETTING_ENABLED,
        if enabled { "1" } else { "0" },
    )?;
    Ok(tracking::read_state(&app))
}

#[tauri::command]
pub fn set_poll_seconds(
    app: AppHandle,
    state: State<'_, AppState>,
    seconds: i64,
) -> Result<TrackingState, AppError> {
    let clamped = seconds.clamp(30, 3600);
    repo::setting_set(
        &state.db,
        tracking::SETTING_POLL_SECONDS,
        &clamped.to_string(),
    )?;
    Ok(tracking::read_state(&app))
}

#[tauri::command]
pub fn set_notify_unlocks(
    app: AppHandle,
    state: State<'_, AppState>,
    enabled: bool,
) -> Result<TrackingState, AppError> {
    repo::setting_set(
        &state.db,
        tracking::SETTING_NOTIFY_UNLOCKS,
        if enabled { "1" } else { "0" },
    )?;
    Ok(tracking::read_state(&app))
}

#[tauri::command]
pub fn get_sessions(
    state: State<'_, AppState>,
    limit: Option<i64>,
) -> Result<Vec<SessionRecord>, AppError> {
    let Some(account) = repo::active_account(&state.db)? else {
        return Ok(Vec::new());
    };
    repo::recent_sessions(&state.db, account.id, limit.unwrap_or(25).clamp(1, 200))
}

#[tauri::command]
pub fn get_history(
    state: State<'_, AppState>,
    limit: Option<i64>,
) -> Result<Vec<HistoryEntry>, AppError> {
    let Some(account) = repo::active_account(&state.db)? else {
        return Ok(Vec::new());
    };
    repo::history(&state.db, account.id, limit.unwrap_or(60).clamp(1, 500))
}

#[tauri::command]
pub fn get_today_playtime(state: State<'_, AppState>) -> Result<i64, AppError> {
    let Some(account) = repo::active_account(&state.db)? else {
        return Ok(0);
    };
    repo::session_minutes_today(&state.db, account.id)
}
