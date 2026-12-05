# Tracking Engine

Status: **implemented in 0.3.0** — detection, sessions, unlock polling and notifications are live.
The per-game adapter contract (M6) is still ahead.

## Goal

Know which Steam game is running, follow the user's pinned achievements, and record what actually
changed — without inventing data, injecting into games, or touching anti-cheat.

## Detection

`HKCU\Software\Valve\Steam\RunningAppID` is read every 5 seconds. It is the app id Steam itself
considers running, so it is the most reliable signal available without hooks.

| Signal | Use | Caveat |
|---|---|---|
| `RunningAppID` | primary, implemented | undocumented by Valve; a missing, zero or unreadable value means "no game" |
| Process path under `steamapps/common` | planned fallback | launchers, shared engines and protected processes make it unreliable |
| User selection | planned | the honest escape hatch when detection fails |

A game that Steam does not consider running is not tracked. Nothing is guessed from window titles.

## Session lifecycle

1. **Detect** a new app id → `game_session` row opens (`detection_source = steam_registry`) and a
   `session_event` is written.
2. **Poll** only while the session is open: one `GetPlayerAchievements` call per interval, default
   120 s, configurable 60/120/300 s, never while idle.
3. **Persist then emit**: unlock state is written first, then `tracking://unlock` fires, then the
   notification is shown.
4. **Close** on exit, on replacement by another game, or at app shutdown. Sessions left open by a
   crash are closed on the next launch with reason `app_closed`.

## Provenance

Unlock state comes from Steam and is labelled **Steam verified** everywhere. Manual counters are
labelled **Manual** and never presented as verified. There is no third path.

## Events

```
tracking://state             { enabled, pollSeconds, notifyUnlocks, current }
tracking://session-started   { appid, name, startedAt, sessionId }
tracking://session-ended     { appid, name, startedAt, sessionId }
tracking://unlock            { appid, apiNames[], observedAt }
tracking://engine-error      { code, message, retryable }
```

The UI treats `unlock` as a cache-invalidation signal; it never derives progress from an event.

## Quota behaviour

Idle: zero requests. Tracking: at most one request per poll interval per running game — roughly 30
requests per hour at the default. A full library import is one request; a game's achievement schema is
read only when the user asks.

## Non-goals

Reading game memory, injecting overlays into the render pipeline, bypassing anti-cheat, or claiming
progress a data source did not provide.

## Performance budget

Idle CPU under 1 %, memory under 250 MB. The detection loop is a single registry read every 5 seconds;
polling happens only inside an open session.

## Known limitations

- Only `RunningAppID` is implemented, so games launched outside Steam, or protected processes, may not
  be detected.
- Windows toast notifications may not appear from an unpackaged development build.
- No overlay yet; that is the remaining part of M8.
