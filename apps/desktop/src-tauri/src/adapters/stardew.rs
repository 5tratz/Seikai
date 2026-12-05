//! Stardew Valley adapter (AppID 413150).
//!
//! Source: the game's own save file - a single XML document at
//! `%APPDATA%\StardewValley\Saves\<farm>_<id>\<farm>_<id>`. Read-only, offline,
//! no Steam quota cost.
//!
//! Only rules whose Steam description maps unambiguously to a statistic are
//! declared. Anything that needs inventory contents, distinct-item counts or
//! story flags is deliberately absent, so Seikai shows "no counter" rather than
//! a wrong number.

use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use roxmltree::{Document, Node};

use crate::adapters::{AdapterCapabilities, AdapterStatus, GameAdapter, ProgressSample};
use crate::error::AppError;

pub struct StardewAdapter;

const APPID: i64 = 413_150;

/// Bottom of the mines is level 120 in Stardew Valley.
const MINE_BOTTOM: f64 = 120.0;

impl GameAdapter for StardewAdapter {
    fn id(&self) -> &'static str {
        "seikai.adapter.stardew_valley"
    }

    fn appid(&self) -> i64 {
        APPID
    }

    fn display_name(&self) -> &'static str {
        "Stardew Valley"
    }

    fn capabilities(&self) -> AdapterCapabilities {
        AdapterCapabilities {
            local_save: true,
            steam_stats: false,
            manual_counters: true,
        }
    }

    fn status(&self) -> AdapterStatus {
        match newest_save() {
            Ok(Some(path)) => AdapterStatus {
                adapter_id: self.id().to_string(),
                display_name: self.display_name().to_string(),
                available: true,
                detail: "Reading the newest local save file.".to_string(),
                modified_at: modified_at(&path),
                save_path: Some(path.display().to_string()),
                capabilities: self.capabilities(),
            },
            Ok(None) => AdapterStatus {
                adapter_id: self.id().to_string(),
                display_name: self.display_name().to_string(),
                available: false,
                detail: "No Stardew Valley save was found. Play once, then try again.".to_string(),
                save_path: None,
                modified_at: None,
                capabilities: self.capabilities(),
            },
            Err(error) => AdapterStatus {
                adapter_id: self.id().to_string(),
                display_name: self.display_name().to_string(),
                available: false,
                detail: format!("Could not inspect the save folder: {error}"),
                save_path: None,
                modified_at: None,
                capabilities: self.capabilities(),
            },
        }
    }

    fn read(&self) -> Result<Vec<ProgressSample>, AppError> {
        let Some(path) = newest_save()? else {
            return Err(AppError::Internal(
                "no Stardew Valley save file was found".to_string(),
            ));
        };

        let text = fs::read_to_string(&path)
            .map_err(|error| AppError::Internal(format!("could not read the save: {error}")))?;

        parse_save(&text)
    }
}

fn saves_root() -> Option<PathBuf> {
    let appdata = std::env::var_os("APPDATA")?;
    let root = PathBuf::from(appdata).join("StardewValley").join("Saves");
    root.is_dir().then_some(root)
}

/// The save folder with the most recently written main file.
fn newest_save() -> Result<Option<PathBuf>, AppError> {
    let Some(root) = saves_root() else {
        return Ok(None);
    };

    let mut newest: Option<(PathBuf, u128)> = None;

    let entries = fs::read_dir(&root)
        .map_err(|error| AppError::Internal(format!("could not list saves: {error}")))?;

    for entry in entries.flatten() {
        let folder = entry.path();
        if !folder.is_dir() {
            continue;
        }
        let Some(name) = folder.file_name().and_then(|value| value.to_str()) else {
            continue;
        };
        let main_file = folder.join(name);
        if !main_file.is_file() {
            continue;
        }

        let stamp = fs::metadata(&main_file)
            .and_then(|meta| meta.modified())
            .ok()
            .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
            .map(|duration| duration.as_millis())
            .unwrap_or(0);

        if newest.as_ref().is_none_or(|(_, best)| stamp > *best) {
            newest = Some((main_file, stamp));
        }
    }

    Ok(newest.map(|(path, _)| path))
}

fn modified_at(path: &Path) -> Option<i64> {
    fs::metadata(path)
        .and_then(|meta| meta.modified())
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map(|duration| duration.as_secs() as i64)
}

fn child<'a, 'input>(node: Node<'a, 'input>, name: &str) -> Option<Node<'a, 'input>> {
    node.children().find(|child| child.has_tag_name(name))
}

fn number<'a, 'input>(node: Node<'a, 'input>, name: &str) -> Option<f64> {
    child(node, name)
        .and_then(|element| element.text())
        .and_then(|text| text.trim().parse::<f64>().ok())
}

/// Reads a value out of `<stats><Values><item><key/><value/></item>…`.
fn stat<'a, 'input>(player: Node<'a, 'input>, key: &str) -> Option<f64> {
    let values = child(child(player, "stats")?, "Values")?;

    for item in values.children().filter(|node| node.has_tag_name("item")) {
        // The key is wrapped in <string> and the value in <unsignedInt>, so read
        // through descendants rather than assuming direct text.
        let key_matches = child(item, "key")
            .and_then(|node| node.descendants().find_map(|text| text.text()))
            .is_some_and(|text| text.trim() == key);
        if !key_matches {
            continue;
        }

        let value = child(item, "value")?;
        return value
            .descendants()
            .find_map(|node| node.text())
            .and_then(|text| text.trim().parse::<f64>().ok());
    }

    None
}

/// Parses a Stardew save into declared progress samples.
///
/// Separate from file discovery so it can be tested against a fixture and
/// against a real save without touching the filesystem layout.
pub fn parse_save(text: &str) -> Result<Vec<ProgressSample>, AppError> {
    let document = Document::parse(text)
        .map_err(|error| AppError::Internal(format!("the save file is not valid XML: {error}")))?;

    let player = document
        .root_element()
        .children()
        .find(|node| node.has_tag_name("player"))
        .ok_or_else(|| AppError::Internal("the save has no <player> section".to_string()))?;

    let money = number(player, "totalMoneyEarned").unwrap_or(0.0);
    let deepest_mine = number(player, "deepestMineLevel").unwrap_or(0.0);
    let house = number(player, "houseUpgradeLevel").unwrap_or(0.0);
    let fish = stat(player, "fishCaught").unwrap_or(0.0);

    let skills = [
        number(player, "farmingLevel").unwrap_or(0.0),
        number(player, "miningLevel").unwrap_or(0.0),
        number(player, "combatLevel").unwrap_or(0.0),
        number(player, "foragingLevel").unwrap_or(0.0),
        number(player, "fishingLevel").unwrap_or(0.0),
    ];
    let best_skill = skills.iter().cloned().fold(0.0, f64::max);
    let weakest_skill = skills.iter().cloned().fold(f64::INFINITY, f64::min);

    let mut samples = Vec::new();
    let mut push = |api: &str, current: f64, target: f64, unit: &str| {
        samples.push(ProgressSample {
            api_name: api.to_string(),
            current,
            target,
            unit: Some(unit.to_string()),
        });
    };

    // Money milestones: "Earn X gold" is exactly totalMoneyEarned.
    push("0", money, 15_000.0, "g");
    push("1", money, 50_000.0, "g");
    push("2", money, 250_000.0, "g");
    push("3", money, 1_000_000.0, "g");

    // "Mother Catch: catch 100 fish" - a total count, not distinct species.
    push("27", fish, 100.0, "fish");

    // "The Bottom: reach the lowest level of the mines".
    push("Achievement_TheBottom", deepest_mine, MINE_BOTTOM, "levels");

    // "Singular Talent: reach level 10 in a skill".
    push("Achievement_SingularTalent", best_skill, 10.0, "levels");

    // "Master Of The Five Ways" needs every skill at 10, so the weakest skill
    // is the honest progress figure.
    push(
        "Achievement_MasterOfTheFiveWays",
        if weakest_skill.is_finite() {
            weakest_skill
        } else {
            0.0
        },
        10.0,
        "levels",
    );

    // "Moving Up: upgrade your house".
    push("18", house, 1.0, "upgrade");

    Ok(samples)
}

#[cfg(test)]
mod tests {
    use super::*;

    const FIXTURE: &str = r#"<?xml version="1.0" encoding="utf-8"?>
<SaveGame>
  <player>
    <name>Fixture</name>
    <totalMoneyEarned>52000</totalMoneyEarned>
    <deepestMineLevel>95</deepestMineLevel>
    <houseUpgradeLevel>1</houseUpgradeLevel>
    <farmingLevel>10</farmingLevel>
    <miningLevel>7</miningLevel>
    <combatLevel>4</combatLevel>
    <foragingLevel>6</foragingLevel>
    <fishingLevel>9</fishingLevel>
    <stats>
      <Values>
        <item>
          <key><string>fishCaught</string></key>
          <value><unsignedInt>63</unsignedInt></value>
        </item>
        <item>
          <key><string>daysPlayed</string></key>
          <value><unsignedInt>120</unsignedInt></value>
        </item>
      </Values>
    </stats>
  </player>
</SaveGame>"#;

    fn sample<'a>(samples: &'a [ProgressSample], api: &str) -> &'a ProgressSample {
        samples
            .iter()
            .find(|sample| sample.api_name == api)
            .expect("sample present")
    }

    #[test]
    fn parses_declared_rules_from_a_save() {
        let samples = parse_save(FIXTURE).expect("parse");
        assert_eq!(samples.len(), 9);

        // Money milestones all use the same value so progress is comparable.
        assert_eq!(sample(&samples, "0").current, 52_000.0);
        assert_eq!(sample(&samples, "3").target, 1_000_000.0);

        assert_eq!(sample(&samples, "27").current, 63.0);
        assert_eq!(sample(&samples, "Achievement_TheBottom").current, 95.0);

        // Best skill drives Singular Talent, weakest drives Master of the Five Ways.
        assert_eq!(sample(&samples, "Achievement_SingularTalent").current, 10.0);
        assert_eq!(
            sample(&samples, "Achievement_MasterOfTheFiveWays").current,
            4.0
        );

        assert_eq!(sample(&samples, "18").current, 1.0);
    }

    #[test]
    fn missing_statistics_do_not_become_invented_progress() {
        let sparse = r#"<SaveGame><player><name>Empty</name></player></SaveGame>"#;
        let samples = parse_save(sparse).expect("parse");

        // Rules still exist, but every value is genuinely zero.
        assert!(samples.iter().all(|sample| sample.current == 0.0));
    }

    #[test]
    fn malformed_save_is_an_error_not_a_guess() {
        assert!(parse_save("<SaveGame><player>").is_err());
        assert!(parse_save("<SaveGame></SaveGame>").is_err());
    }
}
