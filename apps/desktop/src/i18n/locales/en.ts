/**
 * English source of truth for interface strings.
 *
 * Keys are grouped by surface. Adding a language means adding a file with the
 * same keys and registering it in `src/i18n/index.ts`; no component changes.
 */
export const en = {
  "app.name": "Seikai",
  "app.tagline": "Achievement companion",

  "nav.group.discover": "Discover",
  "nav.group.track": "Track",
  "nav.group.complete": "Complete",
  "nav.group.system": "System",

  "nav.dashboard": "Dashboard",
  "nav.library": "Game Library",
  "nav.hunting": "Achievement Hunting",
  "nav.tracking": "Live Tracking",
  "nav.statistics": "Statistics",
  "nav.wishlist": "Wishlist",
  "nav.history": "History",
  "nav.profile": "Steam Profile",
  "nav.settings": "Settings",

  "section.gameDetails": "Game Details",
  "section.achievementExplorer": "Achievement Explorer",
  "section.notFound": "Not found",

  "header.search": "Search your library",
  "header.searchHint": "Ctrl K",
  "header.localDatabase": "Local database",
  "header.tracking": "Tracking {game}",
  "header.openSettings": "Open settings",
  "header.minimise": "Minimise",
  "header.maximise": "Maximise",
  "header.restore": "Restore",
  "header.close": "Close",

  "update.available": "Seikai {version} is available",
  "update.current": "you are on {version}",
  "update.get": "Get {version}",
  "update.dismiss": "Dismiss this update reminder",

  "language.title": "Language",
  "language.description":
    "Interface language. English is the only translation for now; more can be added without code changes.",
  "language.label": "Interface language",
} as const;

export type TranslationKey = keyof typeof en;
