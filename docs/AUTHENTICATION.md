# Authentication

Status: **not implemented** (M3). This records the approved design so implementation starts from a
decision rather than a discussion.

## Requirements

- Steam OpenID 2.0, verified **server-side**; never trust a SteamID supplied by the client.
- No Steam password ever touches Seikai.
- The Steam Web API key stays on the server; the desktop client ships no Valve credential.
- Session tokens stored in Windows Credential Manager, never in SQLite or the webview.
- Sign-out revokes server-side and wipes local credentials.

## Flow (M3)

1. App generates `state` + PKCE `code_verifier`, opens the system browser at
   `GET {api}/auth/steam/start?state=…&code_challenge=…` using the opener plugin.
2. Backend stores state + challenge in a signed, encrypted, `HttpOnly`, `__Host-` cookie and redirects
   to `https://steamcommunity.com/openid/login` with `openid.ns`, `openid.mode=checkid_setup`,
   `openid.return_to`, `openid.realm`, and `identifier_select` for identity and claimed ID.
3. Steam redirects to `{api}/auth/steam/callback` with `openid.mode=id_res`. The backend:
   - re-posts the exact query to `check_authentication` and requires `is_valid:true`,
   - confirms `return_to` / `realm` match the deployment,
   - extracts the SteamID64 from `claimed_id` with a strict regex
     (`^https://steamcommunity\.com/openid/id/(\d{17})$`),
   - confirms it matches the state cookie.
4. Backend issues a **single-use, 60 s** authorization code bound to the state and PKCE challenge and
   redirects to `seikai://auth/callback?code=…`.
5. The app exchanges the code at `POST /auth/token` with its verifier and device id, receives an
   access token (15 min) and a rotating refresh token (30 days), and stores them in the OS keyring.
6. Refresh rotates the refresh token; reuse of an old token revokes the device session.

## Rejections that must be tested

- `is_valid:false`, missing `is_valid`, malformed body.
- `claimed_id` for a different host or a malformed SteamID.
- Mismatched `return_to` / `realm`; missing or mismatched state cookie.
- Replayed authorization code; expired code; wrong PKCE verifier.
- Refresh-token reuse after rotation.

## Open decisions

- Backend host and domain (`api.seikai.app` placeholder).
- Whether a documented self-host mode ships alongside the hosted backend.
