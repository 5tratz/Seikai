import { describe, expect, it } from "vitest";

import { formatDate, formatPercent, formatPlaytime, formatRelative } from "./format";

describe("formatPlaytime", () => {
  it("distinguishes never played from a short session", () => {
    expect(formatPlaytime(0)).toBe("Never played");
    expect(formatPlaytime(-5)).toBe("Never played");
    expect(formatPlaytime(45)).toBe("45 min");
  });

  it("switches to hours with one decimal, then whole hours", () => {
    expect(formatPlaytime(60)).toBe("1.0 h");
    expect(formatPlaytime(754)).toBe("12.6 h");
    expect(formatPlaytime(6000)).toBe("100 h");
  });
});

describe("formatPercent", () => {
  it("renders an unknown total as an em dash, never as zero", () => {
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
