//! The compact overlay window.
//!
//! A normal Tauri window: always-on-top, undecorated, click-through and hidden by
//! default. It shows Seikai's own data only - it never injects into a game, and
//! it cannot draw over exclusive-fullscreen titles.

use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

use crate::error::AppError;
use crate::repo;
use crate::state::AppState;

pub const SETTING_OVERLAY: &str = "overlay.enabled";
pub const SETTING_OPACITY: &str = "overlay.opacity";
pub const SETTING_SHORTCUT: &str = "overlay.shortcut";

pub const DEFAULT_SHORTCUT: &str = "Ctrl+Shift+O";
const DEFAULT_OPACITY: f64 = 0.72;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OverlayPrefs {
    pub visible: bool,
    pub opacity: f64,
    pub shortcut: String,
}

fn overlay_window(app: &AppHandle) -> Result<tauri::WebviewWindow, AppError> {
    app.get_webview_window("overlay")
        .ok_or_else(|| AppError::Internal("the overlay window is not configured".to_string()))
}

pub fn read_prefs(app: &AppHandle, state: &AppState) -> Result<OverlayPrefs, AppError> {
    let visible = app
        .get_webview_window("overlay")
        .and_then(|window| window.is_visible().ok())
        .unwrap_or(false);

    let opacity = repo::setting_get(&state.db, SETTING_OPACITY)?
        .and_then(|value| value.parse::<f64>().ok())
        .unwrap_or(DEFAULT_OPACITY)
        .clamp(0.25, 0.95);

    let shortcut = repo::setting_get(&state.db, SETTING_SHORTCUT)?
        .unwrap_or_else(|| DEFAULT_SHORTCUT.to_string());

    Ok(OverlayPrefs {
        visible,
        opacity,
        shortcut,
    })
}

fn notify(app: &AppHandle) {
    let _ = app.emit("overlay://prefs", ());
}

/// Shows or hides the overlay. Safe to call from the hotkey handler or the UI.
pub fn toggle(app: &AppHandle) {
    let Some(window) = app.get_webview_window("overlay") else {
        return;
    };

    let visible = window.is_visible().unwrap_or(false);

    if visible {
        let _ = window.hide();
    } else {
        let _ = window.set_ignore_cursor_events(true);
        let _ = window.set_always_on_top(true);
        let _ = window.show();
    }

    notify(app);
}

/// Registers the single overlay hotkey, replacing any previous one.
///
/// The new combination is parsed before the old one is removed, so a typo cannot
/// leave the user without a working hotkey.
pub fn register_shortcut(app: &AppHandle, combo: &str) -> Result<(), AppError> {
    use tauri_plugin_global_shortcut::Shortcut;

    let parsed: Shortcut = combo.parse().map_err(|_| {
        AppError::Internal(format!(
            "\"{combo}\" is not a shortcut Windows understands. Try Ctrl+Shift+O."
        ))
    })?;

    let manager = app.global_shortcut();
    let _ = manager.unregister_all();

    manager.register(parsed).map_err(|error| {
        AppError::Internal(format!(
            "Windows rejected the shortcut \"{combo}\": {error}"
        ))
    })
}

pub fn handle_shortcut(app: &AppHandle, state: ShortcutState) {
    if state == ShortcutState::Pressed {
        toggle(app);
    }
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
    notify(&app);
    Ok(visible)
}

#[tauri::command]
pub fn get_overlay_prefs(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<OverlayPrefs, AppError> {
    read_prefs(&app, &state)
}

#[tauri::command]
pub fn set_overlay_opacity(
    app: AppHandle,
    state: State<'_, AppState>,
    opacity: f64,
) -> Result<OverlayPrefs, AppError> {
    let clamped = opacity.clamp(0.25, 0.95);
    repo::setting_set(&state.db, SETTING_OPACITY, &format!("{clamped:.2}"))?;
    notify(&app);
    read_prefs(&app, &state)
}

#[tauri::command]
pub fn set_overlay_shortcut(
    app: AppHandle,
    state: State<'_, AppState>,
    shortcut: String,
) -> Result<OverlayPrefs, AppError> {
    let trimmed = shortcut.trim().to_string();
    if trimmed.is_empty() {
        return Err(AppError::Internal(
            "the shortcut cannot be empty".to_string(),
        ));
    }

    register_shortcut(&app, &trimmed)?;
    repo::setting_set(&state.db, SETTING_SHORTCUT, &trimmed)?;
    notify(&app);
    read_prefs(&app, &state)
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

#[cfg(test)]
mod tests {
    use super::*;

    /// The hotkey only works if the string we ship actually parses. A silent
    /// failure here would look like "the overlay shortcut does nothing".
    #[test]
    fn the_default_shortcut_is_understood() {
        use tauri_plugin_global_shortcut::Shortcut;

        assert!(
            DEFAULT_SHORTCUT.parse::<Shortcut>().is_ok(),
            "the shipped default {DEFAULT_SHORTCUT} must parse"
        );

        for combination in [
            "Ctrl+Shift+O",
            "Ctrl+Alt+F9",
            "Shift+F10",
            "Ctrl+Shift+Space",
        ] {
            assert!(
                combination.parse::<Shortcut>().is_ok(),
                "{combination} should be a valid shortcut"
            );
        }

        for nonsense in ["", "definitely not a shortcut", "Ctrl+NotAKey"] {
            assert!(
                nonsense.parse::<Shortcut>().is_err(),
                "{nonsense:?} should be rejected"
            );
        }
    }

    #[test]
    fn the_opacity_default_is_in_range() {
        assert!((0.25..=0.95).contains(&DEFAULT_OPACITY));
    }
}
