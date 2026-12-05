// Probes the Steam Web API with the developer key from .env.local and prints
// response *shapes* only. Never prints the key. Useful before/while writing the
// Steam client, and for capturing fixtures.
//
//   node scripts/probe-steam-api.mjs [steamid64] [appid]

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const envText = readFileSync(resolve(root, ".env.local"), "utf8");
const key = envText.match(/^STEAM_WEB_API_KEY=(.+)$/m)?.[1]?.trim();

if (!key) {
  console.error("No STEAM_WEB_API_KEY in .env.local");
  process.exit(1);
}

const steamid = process.argv[2] ?? "76561197960287930"; // a public Valve account
const appid = process.argv[3] ?? "440"; // Team Fortress 2

const BASE = "https://api.steampowered.com";

function shape(value, depth = 0) {
  if (depth > 3) return "…";
  if (Array.isArray(value)) {
    return value.length === 0 ? "[]" : [shape(value[0], depth + 1)];
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v, depth + 1)]));
  }
  return typeof value;
}

async function call(label, path, params) {
  const url = new URL(`${BASE}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  url.searchParams.set("key", key);
  url.searchParams.set("format", "json");

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    const text = await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* not json */
    }
    console.log(`\n=== ${label} ===`);
    console.log(`status ${response.status}  bytes ${text.length}`);
    if (json) {
      console.log(JSON.stringify(shape(json), null, 2));
      // Error payloads are the interesting part for private data.
      const err =
        json?.playerstats?.error ??
        json?.response?.error ??
        (Object.keys(json?.response ?? {}).length === 0 ? "(empty response object)" : null);
      if (err) console.log(`ERROR PAYLOAD: ${err}`);
    } else {
      console.log(text.slice(0, 300));
    }
  } catch (error) {
    console.log(`\n=== ${label} ===`);
    console.log(`REQUEST FAILED: ${error.name}: ${error.message}`);
  }
}

await call("GetPlayerSummaries", "/ISteamUser/GetPlayerSummaries/v2/", { steamids: steamid });
await call("GetOwnedGames", "/IPlayerService/GetOwnedGames/v1/", {
  steamid,
  include_appinfo: 1,
  include_played_free_games: 1,
});
await call("GetSchemaForGame", "/ISteamUserStats/GetSchemaForGame/v2/", { appid, l: "english" });
await call("GetPlayerAchievements", "/ISteamUserStats/GetPlayerAchievements/v1/", {
  steamid,
  appid,
  l: "english",
});
await call("GetGlobalAchievementPercentages", "/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/", {
  gameid: appid,
});
await call("GetUserStatsForGame", "/ISteamUserStats/GetUserStatsForGame/v2/", { steamid, appid });
await call("ResolveVanityURL", "/ISteamUser/ResolveVanityURL/v1/", { vanityurl: "gaben", url_type: 1 });
