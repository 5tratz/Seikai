use serde::ser::SerializeStruct;

/// Errors that can cross the IPC boundary.
///
/// They are serialised as `{ code, message }` so the UI can branch on a stable
/// code instead of matching on human-readable text.
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("local database error: {0}")]
    Database(#[from] rusqlite::Error),

    #[error("filesystem error: {0}")]
    Io(#[from] std::io::Error),

    #[error("the local database lock was poisoned by a previous failure")]
    LockPoisoned,

    #[error("{0}")]
    Credentials(String),

    #[error("{0}")]
    Internal(String),

    #[error("window error: {0}")]
    Window(#[from] tauri::Error),

    #[error("{0}")]
    Steam(#[from] crate::steam::SteamError),
}

impl AppError {
    pub fn code(&self) -> &'static str {
        match self {
            AppError::Database(_) => "database_error",
            AppError::Io(_) => "io_error",
            AppError::LockPoisoned => "lock_poisoned",
            AppError::Credentials(_) => "credentials_error",
            AppError::Internal(_) => "internal_error",
            AppError::Window(_) => "window_error",
            AppError::Steam(error) => error.code(),
        }
    }
}

impl serde::Serialize for AppError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        let mut state = serializer.serialize_struct("AppError", 2)?;
        state.serialize_field("code", self.code())?;
        state.serialize_field("message", &self.to_string())?;
        state.end()
    }
}
