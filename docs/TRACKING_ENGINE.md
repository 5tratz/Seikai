# Tracking Engine

Status: **not implemented** (M5). Design approved in M0.

## Goal

Know which Steam game is running, follow the user's pinned achievements, and record what actually
changed — without inventing data, injecting into games, or touching anti-cheat.

## Detection

| Signal | Use | Caveat |
|---|---|---|
| `HKCU\Software\Valve\Steam\RunningAppID` | primary | undocumented by Valve; may be stale; treat missing/0 as "no game" |
| Process path under `steamapps/common/<installdir>` | corroboration / fallback | launchers, shared engines, protected processes deny handle access |
| User selection | always available | the honest escape hatch when detection fails |

Library locations come from `libraryfolders.vdf` and per-game `appmanifest_<appid>.acf` (via the
`steamlocate` crate). Transitions are debounced (~5 s hysteresis) so a launcher boot does not create a
phantom session.

## Lifecycle

1. **Detect** a game → open `game_session` (source recorded: registry, process or manual).
2. **Poll** only while the session is open, with jitter and exponential backoff on 429/403/5xx, bounded
   by a pre-flight quota budget derived from `api_call_log`.
3. **Evaluate** rules → `progress_snapshot` rows with `source` + `confidence` + evidence.
4. **Persist, then emit** the Tauri event; a crash loses an animation, never history.
5. **Close** on exit, app close, replacement or timeout, with a recorded reason.

## Provenance

Every sample carries `source`, `confidence`, `observed_at` (when Seikai saw it, not when it happened)
and optionally the adapter id and an evidence pointer. The UI renders a badge from `confidence`; there
is no default and no unlabelled number.

## Events

```
tracking://session-started   { appid, startedAt, detectionSource }
tracking://progress          { appid, apiName, current, target, unit, provenance }
tracking://unlock            { appid, apiName, unlockedAt, source }
tracking://session-ended     { sessionId, appid, durationSec, reason }
tracking://engine-error      { code, message, retryable }
```

## Non-goals

Reading game memory, injecting overlays into the render pipeline, bypassing anti-cheat, or claiming
progress a data source did not provide.

## Performance budget

Idle (no game running): no polling at all. Active session: one achievement refresh per ~90 s, one
stat refresh per ~120 s, both jittered; idle CPU under 1 % and memory under 250 MB.
