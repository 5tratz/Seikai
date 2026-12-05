//! Migration registry.
//!
//! Migrations are append-only: add a new `Migration` with the next version and a
//! new SQL file in `src-tauri/migrations/`. Never edit or reorder an entry that
//! has shipped — an installed database will never re-run it.

pub struct Migration {
    pub version: i64,
    pub description: &'static str,
    pub sql: &'static str,
}

pub const MIGRATIONS: &[Migration] = &[Migration {
    version: 1,
    description: "initial schema: identity, catalogue, player state, tracking, history",
    sql: include_str!("../../migrations/0001_init.sql"),
}];

/// Schema version an up-to-date database reports in `PRAGMA user_version`.
pub const fn latest_version() -> i64 {
    match MIGRATIONS.last() {
        Some(migration) => migration.version,
        None => 0,
    }
}
