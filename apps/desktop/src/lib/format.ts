/** Presentation helpers. Pure functions so they can be unit tested. */

export function formatPlaytime(minutes: number): string {
  if (minutes <= 0) {
    return "Never played";
  }
  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = minutes / 60;
  if (hours >= 100) {
    return `${formatCount(Math.round(hours))} h`;
  }
  return `${hours.toFixed(1)} h`;
}

export function formatCount(value: number): string {
  return new Intl.NumberFormat("en-GB").format(value);
}

/** "45h 28m", "12m", or "0m". */
export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return "0m";
  }
  const whole = Math.round(minutes);
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  return hours > 0 ? `${hours}h ${String(rest).padStart(2, "0")}m` : `${rest}m`;
}

/** Parses a `YYYY-MM-DD` label as a UTC date, so no timezone shifts the day. */
export function parseDay(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}

/** `YYYY-MM-DD` for a UTC date. */
export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Local calendar day as `YYYY-MM-DD`.
 *
 * Session rows are bucketed by SQLite's `localtime`, so matching those keys with
 * UTC dates shifts a day for anyone east or west of UTC. Statistics must use
 * this instead of `isoDay`.
 */
export function localDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayLocalDay(): string {
  return localDay(new Date());
}

export function parseLocalDay(day: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, date ?? 1);
}

export function todayIso(): string {
  return new Date().toLocaleDateString("en-CA");
}

export function formatPercent(value: number | null): string {
  if (value === null || Number.isNaN(value)) {
    return "-";
  }
  return `${Math.round(value)}%`;
}

/** Steam timestamps are unix seconds. */
export function formatDate(unixSeconds: number | null): string {
  if (!unixSeconds) {
    return "-";
  }
  return new Date(unixSeconds * 1000).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Compact date for chart axes. */
export function formatShortDate(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  });
}

export function formatRelative(unixSeconds: number | null): string {
  if (!unixSeconds) {
    return "never";
  }
  const seconds = Math.max(0, Math.floor(Date.now() / 1000) - unixSeconds);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)} h ago`;
  if (seconds < 2_592_000) return `${Math.floor(seconds / 86_400)} d ago`;
  return formatDate(unixSeconds);
}

export const RARITY_LABEL: Record<string, string> = {
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  very_rare: "Very rare",
  ultra_rare: "Ultra rare",
};

/** "Nov 27, 2026, 3:33 AM" - the shape Steam uses for unlock timestamps. */
export function formatDateTime(unixSeconds: number | null): string {
  if (!unixSeconds) {
    return "-";
  }

  return new Date(unixSeconds * 1000).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
/** "105.6 hours" - the game page shows exact playtime, not a rounded label. */
export function formatPlaytimeHours(minutes: number): string {
  if (minutes <= 0) {
    return "Never played";
  }

  const hours = minutes / 60;
  const text = new Intl.NumberFormat("en-GB", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(hours);

  return `${text} hours`;
}