# Project Brief

Transcribed from `Steam_Achievement_Companion_AI_Project_Brief.docx` (the original document is the
authority; this copy exists so the repository is self-contained).

## Primary goal

Build a polished, reliable Steam achievement companion — not just an achievement viewer. Players
should be able to explore their library, understand what remains to complete a game, track supported
progress while playing, and work towards 100% completion.

Three pillars: **Discover** (library, game details, achievement definitions and rarity) · **Track**
(pinned goals, supported live progress, sessions and notifications) · **Complete** (roadmaps,
completion statistics, history and 100% milestones).

Tech stack required: Tauri 2 · React · TypeScript · Rust · SQLite · Steam Web API, with Tailwind CSS
+ shadcn/ui, Framer Motion, Zustand, TanStack Query, Recharts, Steam OpenID, and a recommended
server-side service.

## How the AI developer must work

- Never build the whole application in one pass; work through the milestones.
- Produce a technical blueprint first; write no application code until it is approved.
- Inspect the existing project and state which files will change before substantial work.
- One coherent feature at a time; run checks and tests before declaring completion.
- Never present mock, placeholder or manually entered functionality as genuine Steam integration.
- Never invent Steam API capabilities; verify against official Valve documentation.
- Preserve working functionality; avoid unnecessary rewrites, dependencies and unrelated changes.
- Ask one focused question when a decision genuinely blocks progress.
- Keep documentation and status current as the code evolves.
- Do not start the next milestone until the current one has been reviewed and approved.

## Features

**Steam account and library** — Steam OpenID sign-in showing the verified SteamID64 and accessible
profile data; owned games, recently played and playtime where permitted; artwork, AppID, search,
sorting, filters and completion summaries; graceful handling of private profiles, unavailable data,
API errors and incomplete metadata.

**Game and achievement explorer** — all achievement definitions (name, description, icon, hidden
state, unlock state); unlock dates when supplied and global rarity when available; filters for locked,
unlocked, hidden, rare and tracked; explicit labelling where no progress counter exists.

**Achievement hunting mode** — pin a small set of achievements per game; show current progress,
remaining objectives, recently completed goals and session activity; personal notes and manual
counters where automatic tracking is unavailable; recommendations and roadmaps only from reliable
metadata or clearly labelled community data.

**Live tracking and game integrations** — detect running Steam games and identify them by AppID where
possible; a modular Rust tracking engine with game-specific adapters; read only legitimate accessible
sources (documented APIs, supported telemetry, game-generated statistics, user-authorised local save
data); push progress to React through Tauri events and persist appropriate history; distinguish
Steam-verified unlocks, automatically detected progress and manually entered progress in both data
and UI.

**Notifications and overlay** — configurable desktop notifications for unlocks and meaningful
milestones; an optional compact overlay showing the current game and pinned achievements; position,
size, opacity, duration, sound and animation preferences where technically supported; no injection
into games, no interference with rendering, no anti-cheat bypassing.

**Statistics and future community features** — unlocked achievements, completed games, completion
percentages, rarest achievements and progress over time; achievement history, wishlist and session
history; later consideration of friends comparison, public profiles, community guides, completion
prediction and optional cloud sync. Estimates and community data are always labelled and never
presented as verified facts.

## Critical technical reality: achievement progress

Do not assume Steam exposes live incremental progress for every achievement. The Web API provides
achievement definitions, player unlock status and certain game statistics, but does not universally
expose counters such as "47 of 100 items collected". Availability and meaning of statistics vary by
game, and a game-specific integration may be needed for intermediate progress.

Design around separate, explicit sources: Steam achievement status (authoritative), Steam player
statistics (only those actually exposed), game-specific integrations (supported telemetry, documented
interfaces, legitimate local data), and manual progress (clearly labelled).

Never fabricate progress, assume a game supports a statistic, modify game memory, bypass anti-cheat,
or claim a manual counter is Steam-verified. Define data freshness, provenance and confidence.

## Architecture expectations

React frontend (screens, components, navigation, state, presentation); Tauri/Rust layer (native
desktop functions, process detection, tracking orchestration, local events, secure local operations);
backend service (Steam OpenID callback and validation, protected credentials, session handling,
optional future cloud functions); SQLite (cache, preferences, tracking configuration, progress
snapshots, session history, notes); Steam modules (typed clients, caching, error handling,
privacy-aware behaviour, rate-conscious refresh); a game adapter interface (identity, supported
sources, capability declarations, progress parsing and validation).

## Design direction

Premium and modern rather than a generic admin dashboard: dark-first palette with deep charcoal
surfaces and a restrained violet, purple or electric-blue accent; clear typography, consistent
spacing, polished artwork, compact but readable cards, subtle gradients, restrained glass, purposeful
motion, accessible contrast; light mode and preferences later.

Navigation: Dashboard · Game Library · Achievement Hunting · Live Tracking · Statistics · Wishlist ·
History · Friends (later) · Settings · Steam Profile.

## Quality, security and testing

Keep private API keys and backend secrets out of the frontend bundle and distributed client. Verify
Steam OpenID responses server-side; do not trust a client-supplied SteamID. Use secure session handling
and minimum required Tauri permissions. Treat Steam privacy restrictions and API failures as normal
states. Use migrations, never destructive schema changes without a plan. Unit-test progress
calculations, parsers, validation and business logic. Integration-test authentication, API handling,
persistence and tracking events. Test Windows behaviour, offline behaviour, restart recovery and
background resource usage. Use Git from the beginning and commit after each stable milestone. Do not
claim a feature works until its behaviour has been tested.

## Milestones

M0 blueprint → M1 foundation → M2 UI foundation (clearly marked mock data) → M3 Steam authentication
→ M4 Steam data → M5 tracking engine → M6 first game integration → M7 achievement hunting → M8 desktop
experience → M9 statistics and polish → M10 release preparation.

Detailed acceptance criteria and current status live in [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md).

## Resuming work in a new session

> Read this project brief and all current files in the docs/ folder. Inspect the actual source code
> and Git state. Summarise what is implemented, what has been tested, what is incomplete, known bugs
> and the next approved task. Do not assume a planned feature exists just because it appears in the
> brief. Do not change anything until you have reported the current state and proposed the next step.
