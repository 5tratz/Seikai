# Game Integrations

Status: **not implemented** (M6). This is the contract adapters must satisfy.

## Adapter contract

```rust
pub trait GameAdapter: Send + Sync {
    fn id(&self) -> &'static str;                 // e.g. "seikai.adapter.example"
    fn app_id(&self) -> u32;
    fn capabilities(&self) -> AdapterCapabilities;
    fn rules(&self) -> &[StatRule];               // stat -> achievement, declared and testable
    fn read(&self, ctx: &AdapterContext) -> Result<Vec<ProgressSample>, AdapterError>;
    fn validate(&self, sample: &ProgressSample) -> Validation;
}
```

Capabilities are declared, not assumed: `steam_player_stats`, `local_save_files`, `local_log_files`,
`in_game_telemetry`, `manual_counters`, `achievement_stat_mapping`. A capability that is declared but
not implemented is a bug, and one that is implemented but not declared is a review rejection.

Reading rules: read-only, user-authorised paths, no memory access, no network calls of its own, no
writes back to the game's files. If a file cannot be parsed, emit an adapter error — never zeros.

## Choosing the first game (M6)

All must be true:

1. Single-player and offline-playable (no anti-cheat surface, no server dependency).
2. Either exposes `has_community_visible_stats = true`, **or** writes a stable, documented,
   human-readable save/log file whose counters map unambiguously to achievements.
3. The counter → achievement mapping is unambiguous (no hidden intermediate thresholds).
4. The game is owned by the developer and can be tested repeatedly.
5. Progress data is meaningful to the user (not a single binary condition).

Candidate evaluation is recorded here before implementation starts.

## Per-adapter documentation

Each adapter must add a section recording: game, AppID, data source, file format and version, the rule
table, known failure modes (updates, cloud sync, encoding), test fixtures, and its confidence level.
