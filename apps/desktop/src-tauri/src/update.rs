//! Startup update check against the project's GitHub releases.
//!
//! Deliberately *not* the Tauri updater: this is a friendly reminder that opens
//! the release page, not a silent background install. Nothing is downloaded or
//! executed, so no signing key is needed and the user stays in control.

use serde::{Deserialize, Serialize};

pub const REPO_OWNER: &str = "5tratz";
pub const REPO_NAME: &str = "Seikai";

const USER_AGENT: &str = concat!("Seikai/", env!("CARGO_PKG_VERSION"));

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheck {
    pub current_version: String,
    pub latest_version: Option<String>,
    pub release_url: Option<String>,
    pub release_name: Option<String>,
    pub published_at: Option<String>,
    pub notes: Option<String>,
    pub update_available: bool,
    /// True when the user already dismissed this exact version.
    pub dismissed: bool,
    /// `ok`, `no_release`, `unreachable`.
    pub status: String,
    pub message: String,
}

#[derive(Debug, Deserialize)]
struct Release {
    #[serde(default)]
    tag_name: String,
    #[serde(default)]
    name: Option<String>,
    #[serde(default)]
    html_url: Option<String>,
    #[serde(default)]
    published_at: Option<String>,
    #[serde(default)]
    body: Option<String>,
}

/// Compares dotted versions, ignoring any pre-release/build suffix.
///
/// Returns `true` when `latest` is strictly newer than `current`.
pub fn is_newer(current: &str, latest: &str) -> bool {
    fn parts(value: &str) -> Vec<u64> {
        value
            .trim()
            .trim_start_matches(['v', 'V'])
            .split(['-', '+'])
            .next()
            .unwrap_or("")
            .split('.')
            .map(|part| part.trim().parse::<u64>().unwrap_or(0))
            .collect()
    }

    let mut a = parts(current);
    let mut b = parts(latest);

    // Pad to the same width so "1.0.0" and "1.0.0.1" compare sensibly.
    let width = a.len().max(b.len()).max(3);
    a.resize(width, 0);
    b.resize(width, 0);

    b > a
}

/// Parses the release payload and decides whether the user should be told.
pub fn evaluate(current: &str, body: &str) -> UpdateCheck {
    let release: Release = match serde_json::from_str(body) {
        Ok(release) => release,
        Err(error) => {
            return UpdateCheck {
                current_version: current.to_string(),
                latest_version: None,
                release_url: None,
                release_name: None,
                published_at: None,
                notes: None,
                update_available: false,
                dismissed: false,
                status: "unreachable".to_string(),
                message: format!("Could not read the release information: {error}"),
            };
        }
    };

    let latest = release
        .tag_name
        .trim()
        .trim_start_matches(['v', 'V'])
        .to_string();

    if latest.is_empty() {
        return UpdateCheck {
            current_version: current.to_string(),
            latest_version: None,
            release_url: None,
            release_name: None,
            published_at: None,
            notes: None,
            update_available: false,
            dismissed: false,
            status: "no_release".to_string(),
            message: "No published release carries a version tag yet.".to_string(),
        };
    }

    let available = is_newer(current, &latest);

    UpdateCheck {
        current_version: current.to_string(),
        latest_version: Some(latest.clone()),
        release_url: release.html_url,
        release_name: release.name,
        published_at: release.published_at,
        notes: release.body.map(|notes| {
            let mut notes = notes.trim().to_string();
            if notes.chars().count() > 280 {
                notes = notes.chars().take(280).collect::<String>() + "…";
            }
            notes
        }),
        update_available: available,
        dismissed: false,
        status: "ok".to_string(),
        message: if available {
            format!("Seikai {latest} is available.")
        } else {
            "Seikai is up to date.".to_string()
        },
    }
}

/// Asks GitHub for the latest release. Network failures are reported, never
/// escalated: an offline user must not see an error dialog.
pub async fn check(current: &str) -> UpdateCheck {
    let url = format!("https://api.github.com/repos/{REPO_OWNER}/{REPO_NAME}/releases/latest");

    let client = match reqwest::Client::builder()
        .user_agent(USER_AGENT)
        .timeout(std::time::Duration::from_secs(20))
        .build()
    {
        Ok(client) => client,
        Err(error) => {
            return offline(current, format!("Could not start the request: {error}"));
        }
    };

    let response = match client
        .get(&url)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
    {
        Ok(response) => response,
        Err(error) => {
            return offline(current, format!("Could not reach GitHub: {error}"));
        }
    };

    if response.status() == reqwest::StatusCode::NOT_FOUND {
        return UpdateCheck {
            current_version: current.to_string(),
            latest_version: None,
            release_url: Some(format!(
                "https://github.com/{REPO_OWNER}/{REPO_NAME}/releases"
            )),
            release_name: None,
            published_at: None,
            notes: None,
            update_available: false,
            dismissed: false,
            status: "no_release".to_string(),
            message: "No published release was found for this repository yet.".to_string(),
        };
    }

    if !response.status().is_success() {
        return offline(
            current,
            format!("GitHub answered with HTTP {}", response.status()),
        );
    }

    match response.text().await {
        Ok(body) => evaluate(current, &body),
        Err(error) => offline(current, format!("Could not read the response: {error}")),
    }
}

fn offline(current: &str, message: String) -> UpdateCheck {
    UpdateCheck {
        current_version: current.to_string(),
        latest_version: None,
        release_url: None,
        release_name: None,
        published_at: None,
        notes: None,
        update_available: false,
        dismissed: false,
        status: "unreachable".to_string(),
        message,
    }
}

/// Current application version, as reported to users.
pub fn current_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn newer_versions_are_detected() {
        assert!(is_newer("0.5.0", "0.6.0"));
        assert!(is_newer("0.5.0", "v0.5.1"));
        assert!(is_newer("0.5.9", "0.10.0"));
        assert!(is_newer("1.0.0", "1.0.0.1"));
        assert!(!is_newer("0.6.0", "0.6.0"));
        assert!(!is_newer("0.6.0", "0.5.9"));
        assert!(!is_newer("0.6.0", "v0.6.0-beta"));
    }

    #[test]
    fn release_payload_produces_a_friendly_update() {
        let body = r#"{
            "tag_name": "v0.6.0",
            "name": "Seikai 0.6.0",
            "html_url": "https://github.com/5tratz/Seikai/releases/tag/v0.6.0",
            "published_at": "2026-12-06T10:00:00Z",
            "body": "Adds tray support."
        }"#;

        let check = evaluate("0.5.0", body);
        assert!(check.update_available);
        assert_eq!(check.latest_version.as_deref(), Some("0.6.0"));
        assert_eq!(check.status, "ok");
        assert!(check.message.contains("0.6.0"));
        assert_eq!(check.notes.as_deref(), Some("Adds tray support."));
    }

    #[test]
    fn same_version_is_not_an_update() {
        let body = r#"{"tag_name":"v0.5.0","html_url":"https://example.test"}"#;
        let check = evaluate("0.5.0", body);
        assert!(!check.update_available);
        assert_eq!(check.message, "Seikai is up to date.");
    }

    #[test]
    fn malformed_payload_is_reported_not_raised() {
        let check = evaluate("0.5.0", "not json");
        assert!(!check.update_available);
        assert_eq!(check.status, "unreachable");
    }

    #[test]
    fn untagged_release_is_reported() {
        let check = evaluate("0.5.0", r#"{"name":"Draft"}"#);
        assert!(!check.update_available);
        assert_eq!(check.status, "no_release");
    }
}
