# Steam Integration

Everything here was checked against Valve's documentation in December 2026 and is recorded so future
work never relies on memory. Re-verify before changing a request.

Sources: [Steam Web API access + OpenID](https://steamcommunity.com/dev),
[WebAPI method index](https://wiki.teamfortress.com/wiki/WebAPI),
[GetPlayerAchievements](https://wiki.teamfortress.com/wiki/WebAPI/GetPlayerAchievements),
[GetSchemaForGame](https://wiki.teamfortress.com/wiki/WebAPI/GetSchemaForGame),
[GetUserStatsForGame](https://wiki.teamfortress.com/wiki/WebAPI/GetUserStatsForGame),
[GetGlobalAchievementPercentagesForApp](https://wiki.teamfortress.com/wiki/WebAPI/GetGlobalAchievementPercentagesForApp),
[GetOwnedGames](https://wiki.teamfortress.com/wiki/WebAPI/GetOwnedGames).

## Access rules

- Every call needs a **key** (`key=<api key>`); without one the API answers **HTTP 403**.
- Keys are issued per Steam account at `steamcommunity.com/dev/apikey`.
- Published limit: **100,000 calls per day per key**. Seikai budgets well below this.
- Output is JSON by default; `format=json` is explicit in all requests.
- Steam OpenID is **OpenID 2.0 only** - no OAuth, no OIDC, no client secret.

## Capability matrix

| Need | Method | Version | Availability | Notes |
|---|---|---|---|---|
| Unlock state | `ISteamUserStats/GetPlayerAchievements` | v1 | key + readable game details | `playerstats.achievements[]` → `apiname`, `achieved`, `unlocktime`, `name`, `description` |
| Definitions | `ISteamUserStats/GetSchemaForGame` | v2 | key | `game.availableGameStats.achievements[]` → `name`, `displayName`, `description`, `hidden`, `icon`, `icongray`, `defaultvalue` |
| Player stats | `ISteamUserStats/GetUserStatsForGame` | v2 | key, **only** when `has_community_visible_stats` | Developer-defined counters; no achievement mapping |
| Global rarity | `ISteamUserStats/GetGlobalAchievementPercentagesForApp` | v2 | key | `achievementpercentages.achievements[]` → `name`, `percent` (double 0-100) |
| Library | `IPlayerService/GetOwnedGames` | v1 | key + public game details | `response.game_count`, `games[]` → `appid`, `name`, `playtime_forever`, `playtime_2weeks`, `img_icon_url`, `img_logo_url`, `has_community_visible_stats` |
| Recent games | `IPlayerService/GetRecentlyPlayedGames` | v1 | key | same game shape, 2-week window |
| Profile | `ISteamUser/GetPlayerSummaries` | v2 | key | persona, avatar, `communityvisibilitystate`, `profilestate` |
| Current players | `ISteamUserStats/GetNumberOfCurrentPlayers` | v1 | key | not user-specific; low value for Seikai |
| App list | `ISteamApps/GetAppList` | v2 | key | large; cache server-side if ever needed |

Live responses carry extra fields that Valve's wiki page does not document (`rtime_last_played`,
`playtime_windows_foreground`, `playtime_disconnected`, `content_descriptor_ids`). Treat them as
best-effort: use if present, never require them.

## The hard limit: incremental progress

**No documented endpoint returns per-achievement intermediate progress** ("47/100 collected"). Steam
exposes:

1. unlock state and an unlock timestamp (authoritative),
2. achievement definitions,
3. global rarity,
4. developer-defined per-game stats - only for games that publish them, with no published mapping
   from stat to achievement.

Therefore Seikai's progress model is:

| Source | Label | How |
|---|---|---|
| Achievement unlocked | **Steam verified** | `GetPlayerAchievements` |
| Player statistic | **Detected (game stats)** | `GetUserStatsForGame` + a declared `stat_achievement_rule` |
| Local game data | **Detected (local data)** | game adapter reading a documented, read-only file |
| User counter | **Manual** | user-entered, never described as verified |
| Community/estimate | **Estimate** | clearly labelled, never a fact |

An achievement with no declared source is shown as *no counter available* - never as 0 %.

## Privacy behaviour (verified against the live API, December 2026)

Achievement and library data depend on the user's Steam privacy settings ("Game details"). The
observed failure shapes are specific and must each map to a different UI state:

| Condition | HTTP | Body |
|---|---|---|
| Private game details, achievements | **403** | `{"playerstats":{"error":"Profile is not public","success":false}}` |
| Private library | **200** | `{"response":{}}` - no `game_count` key at all |
| Game without stats | **400** | `{}` |
| Rejected API key | **403** | plain text, no `playerstats` object |
| Rate limited | **429** | - |

Because a rejected key and a private profile both return 403, the client distinguishes them by
payload: a JSON `playerstats.error` means privacy, its absence means the key was refused.

`GetOwnedGames` returning an empty object is **not** an empty library. Seikai models `game_count` as
optional so "not visible" and "owns nothing" can never be confused.

These shapes were captured from live requests; exact strings for other privacy configurations will be
added here as they are observed.

## Images

`icon` / `icongray` are absolute URLs. Library artwork is derived from `img_icon_url` and
`img_logo_url` hashes under `media.steampowered.com`. The CSP already allows the Steam CDNs; cache
artwork locally so a CDN change degrades to placeholder art rather than broken layout.

## Things Seikai will not do

- No injection into games, no memory reading, no anti-cheat interaction, no overlay hooks.
- No use of the Steamworks SDK (it requires a partner AppID and a redistributable DLL).
- No undocumented store endpoint as a hard dependency; enrichment only, with a fallback.
- No scraping of Steam Community pages.
- No claim that a manually entered value is Steam-verified.
