# Connection and Credentials

Status: **local key mode implemented in 0.2.0**. The hosted Steam OpenID design from M0 is deferred.

## Decision

On 2026-12-05 the project owner chose **"bring your own key"** over a hosted login service:

| | Local key mode (shipped) | Hosted OpenID (deferred) |
|---|---|---|
| Server required | no | yes, plus a domain and TLS |
| Secret in client | none - the key is the user's own | none - key stays in the backend |
| Onboarding | paste profile URL + API key once | "Sign in through Steam" button |
| Quota | each user's own 100k/day | shared key, proxied and rate-limited |
| Privacy | Valve sees the user's own requests | Valve sees the operator's requests |

The brief's original requirement - verify identity server-side, never trust a client-supplied
SteamID, keep secrets out of the bundle - still holds. In local key mode identity is not asserted by
the client at all: the SteamID64 is resolved from the profile the user provides, and every subsequent
call is authorised by the user's own key. There is no session to forge.

Hosted login can be added later as an optional path without touching the data layer, because the
Steam client and repositories do not know how the key was obtained.

## What happens during onboarding

1. The user pastes a profile URL, custom name, or SteamID64, and a Steam Web API key.
2. The identifier is resolved locally:
   - 17 digits → used directly,
   - `steamcommunity.com/profiles/<id>` → id extracted,
   - `steamcommunity.com/id/<vanity>` or a bare name → `ResolveVanityURL`.
3. `GetPlayerSummaries` is called with the resolved id. A rejected key returns HTTP 403 with no
   `playerstats` body and maps to `InvalidKey`; a missing profile returns an empty player list.
4. Only after Steam accepts both is the persona cached in SQLite and the key written to Credential
   Manager.
5. The library is imported immediately. A privacy failure does not block linking - the account is
   valid, the data is not visible, and the UI says exactly that.

## Storage

- **API key**: Windows Credential Manager, service `app.seikai.companion`, account
  `steam-web-api-key`. DPAPI-backed and per-user; visible and revocable in the OS UI.
- **Never** in SQLite, logs, crash reports, the webview, or the built bundle.
- **SteamID64, persona, avatar, playtime, achievements**: SQLite only, under the user's own
  `%APPDATA%`.
- Disconnecting deletes the credential and cascades away every cached row for that account.

## Threat model

| Threat | Control |
|---|---|
| Key stolen from disk | OS credential store, not a project file; revocable by the user at any time |
| Key leaked to a third party | Only ever sent to `api.steampowered.com` over TLS (rustls) |
| XSS in the webview reading the key | The key never crosses the IPC boundary after onboarding; no command returns it |
| Forged identity | Every request is authenticated by the key itself; the SteamID64 comes from Valve's response, not from user input |
| Malicious profile string | Parsed with a whitelist; anything unrecognised is rejected before a request is made |

## Error taxonomy (verified against the live API)

| Condition | Signal | Seikai behaviour |
|---|---|---|
| Bad key | HTTP 403, non-JSON or no `playerstats.error` | "Key rejected" - ask again, nothing cached |
| Private game details | HTTP 403 + `playerstats.error` | Account linked; library/achievements explained as unavailable |
| No stats for a game | HTTP 400 | "Steam has no achievement data for this game" |
| Empty library object | `{"response":{}}` | Treated as not visible, never as "owns nothing" |
| Rate limited | HTTP 429 | Typed `RateLimited`, retry later |
| Unknown profile | empty `players[]` / `success: 42` | "Could not find that profile" |

## Deferred: hosted OpenID

If it is ever built, the flow stays as designed in the M0 blueprint: server-side
`check_authentication`, `is_valid:true` required, strict `claimed_id` regex, one-time code plus PKCE
handed to the app over a loopback listener, tokens in Credential Manager. Nothing in the current data
layer would need to change.
