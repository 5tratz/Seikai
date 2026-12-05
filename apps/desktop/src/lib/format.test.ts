import { describe, expect, it } from "vitest";

import {
  formatCount,
  formatDate,
  formatDateTime,
  formatPercent,
  formatPlaytime,
  formatPlaytimeHours,
  formatRelative,
  localDay,
  parseLocalDay,
  todayLocalDay,
} from "./format";

describe("formatPlaytime", () => {
  it("distinguishes never played from a short session", () => {
    expect(formatPlaytime(0)).toBe("Never played");
    expect(formatPlaytime(-5)).toBe("Never played");
    expect(formatPlaytime(45)).toBe("45 min");
  });

  it("switches to hours with one decimal, then grouped whole hours", () => {
    expect(formatPlaytime(60)).toBe("1.0 h");
    expect(formatPlaytime(754)).toBe("12.6 h");
    expect(formatPlaytime(6000)).toBe("100 h");
    expect(formatPlaytime(2_327 * 60)).toBe("2,327 h");
  });
});

describe("formatPercent", () => {
  it("renders an unknown total as a dash, never as zero", () => {
    expect(formatPercent(null)).toBe("-");
    expect(formatPercent(0)).toBe("0%");
    expect(formatPercent(66.6)).toBe("67%");
  });
});

describe("formatDate", () => {
  it("treats Steam epoch values as seconds and 0 as unknown", () => {
    expect(formatDate(null)).toBe("-");
    expect(formatDate(0)).toBe("-");
    expect(formatDate(1_700_000_000)).toMatch(/2023/);
  });
});

describe("formatRelative", () => {
  it("describes recent timestamps without a date library", () => {
    const now = Math.floor(Date.now() / 1000);
    expect(formatRelative(now - 30)).toBe("just now");
    expect(formatRelative(now - 120)).toBe("2 min ago");
    expect(formatRelative(now - 7200)).toBe("2 h ago");
    expect(formatRelative(null)).toBe("never");
  });
});

describe("localDay", () => {
  it("formats the local calendar date, not the UTC one", () => {
    // 1 January 2027, 00:30 local. In any negative-offset zone that is still
    // 31 December in UTC, which is the bug this helper exists to avoid.
    const date = new Date(2027, 0, 1, 0, 30);

    expect(localDay(date)).toBe("2027-01-01");
    expect(parseLocalDay("2027-01-01").getDate()).toBe(1);
  });

  it("round-trips through parseLocalDay", () => {
    for (const day of ["2026-12-05", "2026-02-28", "2027-01-01"]) {
      expect(localDay(parseLocalDay(day))).toBe(day);
    }
  });

  it("today matches the system date", () => {
    const now = new Date();
    const expected = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate(),
    ).padStart(2, "0")}`;

    expect(todayLocalDay()).toBe(expected);
  });
});

describe("formatCount", () => {
  it("groups thousands", () => {
    expect(formatCount(999)).toBe("999");
    expect(formatCount(1_358)).toBe("1,358");
  });
});

describe("formatDateTime", () => {
  it("prints a Steam-style timestamp and rejects zero", () => {
    const stamp = Date.UTC(2026, 10, 27, 12, 33) / 1000;

    expect(formatDateTime(stamp)).toContain("Nov 27, 2026");
    expect(formatDateTime(stamp)).toMatch(/\d{1,2}:\d{2}/);
    expect(formatDateTime(null)).toBe("-");
    expect(formatDateTime(0)).toBe("-");
  });
});

describe("formatPlaytimeHours", () => {
  it("shows exact hours with one decimal", () => {
    expect(formatPlaytimeHours(6_336)).toBe("105.6 hours");
    expect(formatPlaytimeHours(0)).toBe("Never played");
    expect(formatPlaytimeHours(139_620)).toBe("2,327.0 hours");
  });
});