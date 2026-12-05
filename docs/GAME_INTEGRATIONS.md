# Game Integrations

Status: **framework and first adapter implemented in 0.5.0** (Stardew Valley). Additional games are
one module each.

## Adapter contract

```rust
pub trait GameAdapter: Send + Sync {
    fn id(&self) -> &'static str;                 // "seikai.adapter.stardew_valley"
    fn appid(&self) -> i64;
    fn display_name(&self) -> &'static str;
    fn capabilities(&self) -> AdapterCapabilities;
    fn status(&self) -> AdapterStatus;            // is the source present and readable?
    fn read(&self) -> Result<Vec<ProgressSample>, AppError>;
}
```

Capabilities are declared, not assumed: `local_save`, `steam_stats`, `manual_counters`. A capability
that is declared but not implemented is a bug.

Reading rules: read-only, user-authorised paths, no memory access, no network calls of its own, no
writes back to the game's files. If a file cannot be parsed, return an error — never zeros.

Progress is stored with `source = 'game_adapter'` and `confidence = 'detected'`, and the UI labels it
**Detected (local save)**. It is never presented as Steam-verified, because it is not: Steam reports
unlock state, the save reports counters.

## Implemented: Stardew Valley (AppID 413150)

| | |
|---|---|
| Source | The game's own save file, single-player and offline |
| Path | `%APPDATA%\StardewValley\Saves\<farm>_<id>\<farm>_<id>` (newest by modification time) |
| Format | XML. Statistic counters live in `<stats><Values><item>` as `key`/`value` pairs |
| Cost | No API calls, no Steam quota |
| Verified against | A real 2.9 MB save on the development machine, plus a fixture in unit tests |

### Declared rules

| Achievement (API name) | Steam description | Statistic | Target |
|---|---|---|---|
| `0` | Greenhorn | `totalMoneyEarned` | 15,000 g |
| `1` | Cowpoke | `totalMoneyEarned` | 50,000 g |
| `2` | Homesteader | `totalMoneyEarned` | 250,000 g |
| `3` | Millionaire | `totalMoneyEarned` | 1,000,000 g |
| `27` | Mother Catch | `stats.fishCaught` | 100 fish |
| `Achievement_TheBottom` | The Bottom | `deepestMineLevel` | 120 levels |
| `Achievement_SingularTalent` | Singular Talent | best of the five skills | 10 levels |
| `Achievement_MasterOfTheFiveWays` | Master Of The Five Ways | weakest of the five skills | 10 levels |
| `18` | Moving Up | `houseUpgradeLevel` | 1 upgrade |

"Master Of The Five Ways" uses the weakest skill because it requires all five at level 10; the
strongest would overstate progress.

### Deliberately not mapped

Achievements needing distinct-item sets, museum contents, inventory checks or story flags have no
rule. They keep showing "no counter available" rather than a number Seikai cannot justify:
`A Complete Collection`, `Fisherman`, `Ol' Mariner`, `Master Angler`, `D.I.Y.`, `Artisan`,
`Craft Master`, `Polyculture`, `Monoculture`, `Full Shipment`, friend/heart milestones, and the
narrative achievements.

### Known failure modes

- Multiple farms: the newest save file wins. Playing an older farm will show the newer farm's values.
- Mods that rewrite the save schema could break the XML paths; parsing then returns an error, and the
  UI says the save could not be read.
- The file is read while the game may be writing it. A partially written save fails to parse and is
  reported; the next read succeeds. Seikai never writes to the save.
- A brand-new farm legitimately reports zero everywhere.

## Choosing the next adapter

All must be true:

1. Single-player and offline-playable (no anti-cheat surface, no server dependency).
2. Either exposes `has_community_visible_stats = true`, **or** writes a stable, documented,
   human-readable save/log file whose counters map unambiguously to achievements.
3. The counter → achievement mapping is unambiguous (no hidden intermediate thresholds).
4. The game is owned by the developer and can be tested repeatedly.
5. Progress data is meaningful to the user.

Candidates on the development machine that still need evaluation: RimWorld (XML saves, but
achievements are not stat-driven), Factorio (binary saves, achievements are event-driven),
Slay the Spire (JSON progress, but achievements are run-completion based).
