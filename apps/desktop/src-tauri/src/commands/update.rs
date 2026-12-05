//! Update check, release-link handling and "start with Windows".

use tauri::{AppHandle, State};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_opener::OpenerExt;

use crate::error::AppError;
use crate::repo;
use crate::state::AppState;
use crate::update::{self, UpdateCheck};

const DISMISSED_KEY: &str = "update.dismissed";

/// Only the project's own GitHub pages may be opened from the app. Built from
/// the repository constant so the owner is named in exactly one place.
fn allowed_prefix() -> String {
    format!("https://github.com/{}/", crate::update::REPO_OWNER)
}

#[tauri::command]
pub async fn check_for_updates(state: State<'_, AppState>) -> Result<UpdateCheck, AppError> {
    let mut check = update::check(update::current_version()).await;

    if let Some(latest) = check.latest_version.clone() {
        let dismissed =
            repo::setting_get(&state.db, DISMISSED_KEY)?.is_some_and(|stored| stored == latest);
        check.dismissed = dismissed;
    }

    Ok(check)
}

#[tauri::command]
pub fn dismiss_update(state: State<'_, AppState>, version: String) -> Result<(), AppError> {
    repo::setting_set(&state.db, DISMISSED_KEY, &version)
}

/// Opens a release page in the user's default browser.
///
/// The URL is checked against the project's GitHub prefix so the webview can
/// never be used to launch an arbitrary page.
#[tauri::command]
pub fn open_release_page(app: AppHandle, url: String) -> Result<(), AppError> {
    if !url.starts_with(&allowed_prefix()) {
        return Err(AppError::Internal(
            "Only the project's GitHub pages can be opened from Seikai.".to_string(),
        ));
    }

    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|error| AppError::Internal(format!("could not open the browser: {error}")))
}

#[tauri::command]
pub fn get_autostart(app: AppHandle) -> Result<bool, AppError> {
    app.autolaunch()
        .is_enabled()
        .map_err(|error| AppError::Internal(format!("could not read the autostart state: {error}")))
}

#[tauri::command]
pub fn set_autostart(app: AppHandle, enabled: bool) -> Result<bool, AppError> {
    let launcher = app.autolaunch();

    if enabled {
        launcher
            .enable()
            .map_err(|error| AppError::Internal(format!("could not enable autostart: {error}")))?;
    } else {
        launcher
            .disable()
            .map_err(|error| AppError::Internal(format!("could not disable autostart: {error}")))?;
    }

    launcher
        .is_enabled()
        .map_err(|error| AppError::Internal(format!("could not read the autostart state: {error}")))
}
