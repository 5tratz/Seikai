//! Game-specific progress adapters.
//!
//! An adapter reads *declared* local data for one game and produces progress
//! samples for named achievements. It never guesses: every sample comes from a
//! rule below, and every value is labelled `detected` rather than verified.

pub mod stardew;

use serde::Serialize;

use crate::error::AppError;

#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdapterCapabilities {
    pub local_save: bool,
    pub steam_stats: bool,
    pub manual_counters: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProgressSample {
    pub api_name: String,
    pub current: f64,
    pub target: f64,
    pub unit: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdapterStatus {
    pub adapter_id: String,
    pub display_name: String,
    pub available: bool,
    pub detail: String,
    pub save_path: Option<String>,
    pub modified_at: Option<i64>,
    pub capabilities: AdapterCapabilities,
}

pub trait GameAdapter: Send + Sync {
    fn id(&self) -> &'static str;
    fn appid(&self) -> i64;
    fn display_name(&self) -> &'static str;
    fn capabilities(&self) -> AdapterCapabilities;
    /// Whether the data source is present and readable right now.
    fn status(&self) -> AdapterStatus;
    /// Reads the source and returns one sample per declared rule.
    fn read(&self) -> Result<Vec<ProgressSample>, AppError>;
}

/// Registry of implemented adapters. Adding a game means adding a module here.
pub fn for_appid(appid: i64) -> Option<Box<dyn GameAdapter>> {
    match appid {
        413_150 => Some(Box::new(stardew::StardewAdapter)),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn registry_only_returns_implemented_adapters() {
        assert!(for_appid(413_150).is_some());
        assert!(for_appid(440).is_none());
    }
}
