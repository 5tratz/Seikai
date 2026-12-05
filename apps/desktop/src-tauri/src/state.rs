use crate::database::Database;

/// Long-lived state shared by every Tauri command.
pub struct AppState {
    pub db: Database,
}

impl AppState {
    pub fn new(db: Database) -> Self {
        Self { db }
    }
}
