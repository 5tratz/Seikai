import {
  Activity,
  ChartColumn,
  History,
  LayoutDashboard,
  Library,
  Settings,
  Star,
  Target,
  UserRound,
} from "lucide-react";

import type { ComponentType, SVGProps } from "react";

import type { TranslationKey } from "../i18n";

export type NavIcon = ComponentType<SVGProps<SVGSVGElement>>;

export interface NavItem {
  to: string;
  labelKey: TranslationKey;
  /** Used in the header when this section is active. */
  sectionKey: TranslationKey;
  icon: NavIcon;
}

export interface NavGroup {
  labelKey: TranslationKey;
  items: NavItem[];
}

/** Mirrors the navigation proposed in the project brief. */
export const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: "nav.group.discover",
    items: [
      { to: "/", labelKey: "nav.dashboard", sectionKey: "nav.dashboard", icon: LayoutDashboard },
      { to: "/library", labelKey: "nav.library", sectionKey: "nav.library", icon: Library },
    ],
  },
  {
    labelKey: "nav.group.track",
    items: [
      { to: "/hunting", labelKey: "nav.hunting", sectionKey: "nav.hunting", icon: Target },
      { to: "/tracking", labelKey: "nav.tracking", sectionKey: "nav.tracking", icon: Activity },
    ],
  },
  {
    labelKey: "nav.group.complete",
    items: [
      { to: "/statistics", labelKey: "nav.statistics", sectionKey: "nav.statistics", icon: ChartColumn },
      { to: "/wishlist", labelKey: "nav.wishlist", sectionKey: "nav.wishlist", icon: Star },
      { to: "/history", labelKey: "nav.history", sectionKey: "nav.history", icon: History },
    ],
  },
  {
    labelKey: "nav.group.system",
    items: [
      { to: "/profile", labelKey: "nav.profile", sectionKey: "nav.profile", icon: UserRound },
      { to: "/settings", labelKey: "nav.settings", sectionKey: "nav.settings", icon: Settings },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

export function findNavItem(pathname: string): NavItem | undefined {
  return ALL_ITEMS.find((item) =>
    item.to === "/" ? pathname === "/" : pathname === item.to || pathname.startsWith(`${item.to}/`),
  );
}

/** Translation key for the current location, including detail routes. */
export function sectionKey(pathname: string): TranslationKey {
  const item = findNavItem(pathname);
  if (item) {
    return item.sectionKey;
  }
  if (pathname.startsWith("/games/")) {
    return pathname.endsWith("/achievements")
      ? "section.achievementExplorer"
      : "section.gameDetails";
  }
  return "section.notFound";
}
