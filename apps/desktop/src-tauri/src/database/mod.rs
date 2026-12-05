mod migrations;

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard};

use rusqlite::Connection;
use serde::Serialize;

use crate::error::AppError;

/// Owns the single SQLite connection.
///
/// A desktop app has one user and one writer, so a mutex-guarded connection is
/// simpler and safer than a pool; every command is short and synchronous. If
/// polling later needs to overlap with UI reads, this is the one place to swap
/// in a pool.
pub struct Database {
    conn: Mutex<Connection>,
    path: PathBuf,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DatabaseHealth {
    pub path: String,
    pub size_bytes: u64,
    pub schema_version: i64,
    pub latest_schema_version: i64,
    pub journal_mode: String,
    pub foreign_keys: bool,
    pub table_count: i64,
    pub sqlite_version: String,
}

impl Database {
    pub fn open(path: &Path) -> Result<Self, AppError> {
        let conn = Connection::open(path)?;
        Self::configure(&conn)?;
        Ok(Self {
            conn: Mutex::new(conn),
            path: path.to_path_buf(),
        })
    }

    /// Used by tests and by code paths that must never touch the user's data.
    #[cfg(test)]
    pub fn open_in_memory() -> Result<Self, AppError> {
        let conn = Connection::open_in_memory()?;
        Self::configure(&conn)?;
        Ok(Self {
            conn: Mutex::new(conn),
            path: PathBuf::from(":memory:"),
        })
    }

    fn configure(conn: &Connection) -> Result<(), AppError> {
        // Foreign keys are off by default in SQLite; every delete rule in the
        // schema depends on them being on.
        conn.pragma_update(None, "foreign_keys", "ON")?;
        conn.pragma_update(None, "busy_timeout", 5_000)?;
        conn.pragma_update(None, "synchronous", "NORMAL")?;
        // WAL is a no-op for in-memory databases; the returned mode is ignored.
        let _ = conn.pragma_update_and_check(None, "journal_mode", "WAL", |_row| Ok(()));
        Ok(())
    }

    /// Applies every pending migration in its own transaction.
    ///
    /// Returns the schema version now in force. Safe to call on every start:
    /// already-applied migrations are skipped.
    pub fn migrate(&self) -> Result<i64, AppError> {
        let mut conn = self.lock()?;
        let current: i64 = conn.pragma_query_value(None, "user_version", |row| row.get(0))?;

        for migration in migrations::MIGRATIONS
            .iter()
            .filter(|m| m.version > current)
        {
            let tx = conn.transaction()?;
            tx.execute_batch(migration.sql)?;
            tx.pragma_update(None, "user_version", migration.version)?;
            tx.commit()?;

            tracing::info!(
                version = migration.version,
                description = migration.description,
                "applied database migration"
            );
        }

        let applied: i64 = conn.pragma_query_value(None, "user_version", |row| row.get(0))?;
        Ok(applied)
    }

    pub fn health(&self) -> Result<DatabaseHealth, AppError> {
        let conn = self.lock()?;

        let schema_version: i64 =
            conn.pragma_query_value(None, "user_version", |row| row.get(0))?;
        let journal_mode: String =
            conn.pragma_query_value(None, "journal_mode", |row| row.get(0))?;
        let foreign_keys: i64 = conn.pragma_query_value(None, "foreign_keys", |row| row.get(0))?;
        let table_count: i64 = conn.query_row(
            "SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
            [],
            |row| row.get(0),
        )?;

        let size_bytes = fs::metadata(&self.path).map(|m| m.len()).unwrap_or(0);

        Ok(DatabaseHealth {
            path: self.path.display().to_string(),
            size_bytes,
            schema_version,
            latest_schema_version: migrations::latest_version(),
            journal_mode,
            foreign_keys: foreign_keys != 0,
            table_count,
            sqlite_version: rusqlite::version().to_string(),
        })
    }

    pub fn sqlite_version(&self) -> &'static str {
        rusqlite::version()
    }

    /// Run a read against the shared connection.
    pub fn read<T>(
        &self,
        operation: impl FnOnce(&Connection) -> rusqlite::Result<T>,
    ) -> Result<T, AppError> {
        let conn = self.lock()?;
        operation(&conn).map_err(AppError::from)
    }

    /// Run a write against the shared connection. The closure receives `&mut`
    /// so it can open a transaction for multi-statement changes.
    pub fn write<T>(
        &self,
        operation: impl FnOnce(&mut Connection) -> rusqlite::Result<T>,
    ) -> Result<T, AppError> {
        let mut conn = self.lock()?;
        operation(&mut conn).map_err(AppError::from)
    }

    fn lock(&self) -> Result<MutexGuard<'_, Connection>, AppError> {
        self.conn.lock().map_err(|_| AppError::LockPoisoned)
    }

    #[cfg(test)]
    fn has_table(&self, name: &str) -> bool {
        let Ok(conn) = self.lock() else {
            return false;
        };
        conn.query_row(
            "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?1",
            [name],
            |_| Ok(()),
        )
        .is_ok()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn migrations_apply_and_are_idempotent() {
        let db = Database::open_in_memory().expect("open in-memory database");

        let first = db.migrate().expect("first migrate");
        assert_eq!(first, migrations::latest_version());

        let second = db.migrate().expect("second migrate");
        assert_eq!(
            second, first,
            "re-running migrations must not change the version"
        );

        let health = db.health().expect("health");
        assert_eq!(health.schema_version, migrations::latest_version());
        assert!(
            health.foreign_keys,
            "foreign key enforcement must be enabled"
        );
    }

    #[test]
    fn initial_schema_contains_the_planned_tables() {
        let db = Database::open_in_memory().expect("open in-memory database");
        db.migrate().expect("migrate");

        for table in [
            "account",
            "auth_session",
            "game",
            "owned_game",
            "achievement_definition",
            "achievement_rarity",
            "player_achievement",
            "player_stat",
            "stat_achievement_rule",
            "game_integration",
            "tracked_achievement",
            "progress_snapshot",
            "game_session",
            "session_event",
            "achievement_event",
            "note",
            "wishlist",
            "api_call_log",
            "cache_entry",
        ] {
            assert!(db.has_table(table), "missing table: {table}");
        }
    }

    #[test]
    fn file_database_uses_wal_and_survives_reopen() {
        // The real app opens a file, not just memory: WAL mode, migrations and
        // reopen behaviour must work on disk. Kept inside `target/` so the test
        // never touches the user's data directory.
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("target")
            .join("test-tmp")
            .join(format!("db-{}", std::process::id()));
        std::fs::create_dir_all(&dir).expect("create temp dir");
        let path = dir.join("seikai.db");

        {
            let db = Database::open(&path).expect("open file database");
            let version = db.migrate().expect("migrate");
            assert_eq!(version, migrations::latest_version());

            let health = db.health().expect("health");
            assert_eq!(
                health.journal_mode.to_lowercase(),
                "wal",
                "a file database must use write-ahead logging"
            );
            assert!(
                health.size_bytes > 0,
                "the database file must exist on disk"
            );
        }

        {
            // Reopening an existing database must not re-run migrations.
            let db = Database::open(&path).expect("reopen file database");
            let version = db.migrate().expect("migrate on existing database");
            assert_eq!(version, migrations::latest_version());
        }

        std::fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn deleting_an_account_cascades_but_keeps_reference_data() {
        let db = Database::open_in_memory().expect("open in-memory database");
        db.migrate().expect("migrate");

        {
            let conn = db.lock().expect("lock");
            conn.execute(
                "INSERT INTO account (id, steamid64, persona_name, linked_at)
                 VALUES (1, '76561197960435530', 'tester', 0)",
                [],
            )
            .expect("insert account");
            conn.execute(
                "INSERT INTO game (appid, name) VALUES (440, 'Team Fortress 2')",
                [],
            )
            .expect("insert game");
            conn.execute(
                "INSERT INTO player_achievement
                   (account_id, appid, api_name, is_unlocked, first_observed_at, last_observed_at)
                 VALUES (1, 440, 'ACH_WIN_ONE_GAME', 1, 0, 0)",
                [],
            )
            .expect("insert achievement");

            conn.execute("DELETE FROM account WHERE id = 1", [])
                .expect("delete account");

            let achievements: i64 = conn
                .query_row("SELECT count(*) FROM player_achievement", [], |row| {
                    row.get(0)
                })
                .expect("count achievements");
            assert_eq!(
                achievements, 0,
                "player state must cascade with the account"
            );

            let games: i64 = conn
                .query_row("SELECT count(*) FROM game", [], |row| row.get(0))
                .expect("count games");
            assert_eq!(
                games, 1,
                "shared game metadata must survive account deletion"
            );
        }
    }
}
