//! Achievement hunting, wishlist and statistics IPC.

use tauri::State;

use crate::error::AppError;
use crate::repo::{self, Activity, PinnedAchievement, Statistics, WishlistItem};
use crate::state::AppState;

#[tauri::command]
pub fn pin_achievement(
    state: State<'_, AppState>,
    appid: i64,
    api_name: String,
) -> Result<(), AppError> {
    let account = repo::active_account(&state.db)?
        .ok_or_else(|| AppError::Credentials("No Steam account is linked.".to_string()))?;
    repo::pin_achievement(&state.db, account.id, appid, &api_name)
}

#[tauri::command]
pub fn unpin_achievement(
    state: State<'_, AppState>,
    appid: i64,
    api_name: String,
) -> Result<(), AppError> {
    let account = repo::active_account(&state.db)?
        .ok_or_else(|| AppError::Credentials("No Steam account is linked.".to_string()))?;
    repo::unpin_achievement(&state.db, account.id, appid, &api_name)
}

#[tauri::command]
pub fn list_pinned(state: State<'_, AppState>) -> Result<Vec<PinnedAchievement>, AppError> {
    let Some(account) = repo::active_account(&state.db)? else {
        return Ok(Vec::new());
    };
    repo::list_pinned(&state.db, account.id)
}

#[tauri::command]
pub fn set_manual_counter(
    state: State<'_, AppState>,
    appid: i64,
    api_name: String,
    current: Option<f64>,
    target: Option<f64>,
    unit: Option<String>,
) -> Result<(), AppError> {
    let account = repo::active_account(&state.db)?
        .ok_or_else(|| AppError::Credentials("No Steam account is linked.".to_string()))?;
    repo::set_manual_counter(
        &state.db,
        account.id,
        appid,
        &api_name,
        current,
        target,
        unit.as_deref(),
    )
}

#[tauri::command]
pub fn set_achievement_note(
    state: State<'_, AppState>,
    appid: i64,
    api_name: String,
    note: Option<String>,
) -> Result<(), AppError> {
    let account = repo::active_account(&state.db)?
        .ok_or_else(|| AppError::Credentials("No Steam account is linked.".to_string()))?;
    repo::set_target_note(&state.db, account.id, appid, &api_name, note.as_deref())
}

#[tauri::command]
pub fn get_statistics(state: State<'_, AppState>) -> Result<Option<Statistics>, AppError> {
    let Some(account) = repo::active_account(&state.db)? else {
        return Ok(None);
    };
    repo::statistics(&state.db, account.id).map(Some)
}

/// Play activity for `7d`, `30d`, `365d` or `all`.
#[tauri::command]
pub fn get_activity(
    state: State<'_, AppState>,
    range: String,
) -> Result<Option<Activity>, AppError> {
    let Some(account) = repo::active_account(&state.db)? else {
        return Ok(None);
    };
    repo::activity(&state.db, account.id, &range).map(Some)
}

#[tauri::command]
pub fn get_wishlist(state: State<'_, AppState>) -> Result<Vec<WishlistItem>, AppError> {
    let Some(account) = repo::active_account(&state.db)? else {
        return Ok(Vec::new());
    };
    repo::wishlist_list(&state.db, account.id)
}

#[tauri::command]
pub fn add_to_wishlist(
    state: State<'_, AppState>,
    appid: i64,
    note: Option<String>,
) -> Result<(), AppError> {
    let account = repo::active_account(&state.db)?
        .ok_or_else(|| AppError::Credentials("No Steam account is linked.".to_string()))?;
    repo::wishlist_add(&state.db, account.id, appid, note.as_deref())
}

#[tauri::command]
pub fn remove_from_wishlist(state: State<'_, AppState>, appid: i64) -> Result<(), AppError> {
    let account = repo::active_account(&state.db)?
        .ok_or_else(|| AppError::Credentials("No Steam account is linked.".to_string()))?;
    repo::wishlist_remove(&state.db, account.id, appid)
}
