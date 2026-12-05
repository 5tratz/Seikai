//! The compact overlay window.
//!
//! A normal Tauri window: always-on-top, undecorated, click-through and hidden by
//! default. It shows Seikai's own data only — it never injects into a game, and
//! it cannot draw over exclusive-fullscreen titles.

use std::time::Duration;

use tauri::{AppHandle, Manager, State};

use crate::error::AppError;
use crate::repo;
use crate::state::AppState;

pub const SETTING_OVERLAY: &str = "overlay.enabled";

fn overlay_window(app: &AppHandle) -> Result<tauri::WebviewWindow, AppError> {
    app.get_webview_window("overlay")
        .ok_or_else(|| AppError::Internal("the overlay window is not configured".to_string()))
}

#[tauri::command]
pub fn get_overlay_visible(state: State<'_, AppState>) -> Result<bool, AppError> {
    repo::setting_bool(&state.db, SETTING_OVERLAY, false)
}

#[tauri::command]
pub fn set_overlay_visible(
    app: AppHandle,
    state: State<'_, AppState>,
    visible: bool,
) -> Result<bool, AppError> {
    let window = overlay_window(&app)?;

    if visible {
        window.set_ignore_cursor_events(true)?;
        window.set_always_on_top(true)?;
        window.show()?;
    } else {
        window.hide()?;
    }

    repo::setting_set(&state.db, SETTING_OVERLAY, if visible { "1" } else { "0" })?;
    Ok(visible)
}

/// Re-shows the overlay on launch when the user left it enabled.
pub fn restore(app: &AppHandle) {
    let enabled = {
        let state = app.state::<AppState>();
        repo::setting_bool(&state.db, SETTING_OVERLAY, false).unwrap_or(false)
    };

    if !enabled {
        return;
    }

    let handle = app.clone();
    tauri::async_runtime::spawn(async move {
        // Let the webview finish loading before showing a transparent window.
        tokio::time::sleep(Duration::from_millis(1500)).await;
        if let Some(window) = handle.get_webview_window("overlay") {
            let _ = window.set_ignore_cursor_events(true);
            let _ = window.set_always_on_top(true);
            let _ = window.show();
        }
    });
}
