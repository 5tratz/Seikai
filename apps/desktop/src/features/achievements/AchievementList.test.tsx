import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Achievement } from "../../types/steam";
import { AchievementList } from "./AchievementList";

function achievement(overrides: Partial<Achievement>): Achievement {
  return {
    apiName: "ACH",
    displayName: "Achievement",
    description: "Do the thing.",
    isHidden: false,
    isUnlocked: false,
    unlockedAt: null,
    iconUrl: "https://example.test/icon.jpg",
    iconGrayUrl: "https://example.test/gray.jpg",
    globalPercent: 12.5,
    rarity: "rare",
    ...overrides,
  };
}

describe("AchievementList", () => {
  it("splits locked from unlocked with counts", () => {
    const items = [
      achievement({ apiName: "A", displayName: "First locked" }),
      achievement({ apiName: "B", displayName: "Second locked" }),
      achievement({
        apiName: "C",
        displayName: "An unlocked one",
        isUnlocked: true,
        unlockedAt: 1_700_000_000,
      }),
    ];

    render(<AchievementList achievements={items} />);

    // Rows also say "Locked" in their date slot, so query the group headings.
    const lockedHeading = screen.getByRole("heading", { level: 3, name: /Locked Achievements/ });
    const unlockedHeading = screen.getByRole("heading", { level: 3, name: /Earned Achievements/ });

    expect(lockedHeading.textContent).toContain("2");
    expect(unlockedHeading.textContent).toContain("1");
  });

  it("omits a group that has no achievements", () => {
    const items = [achievement({ apiName: "A", displayName: "Only locked" })];
    render(<AchievementList achievements={items} />);

    expect(screen.getByRole("heading", { level: 3, name: /Locked Achievements/ })).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 3, name: /Earned Achievements/ })).toBeNull();
  });

  it("renders nothing when the filter matches nothing", () => {
    const { container } = render(<AchievementList achievements={[]} />);
    expect(container.textContent?.trim() ?? "").toBe("");
  });
});
