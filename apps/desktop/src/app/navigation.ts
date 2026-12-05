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

export type NavIcon = ComponentType<SVGProps<SVGSVGElement>>;

export interface NavItem {
  to: string;
  label: string;
  icon: NavIcon;
  /** Shown in the top bar when the section is active. */
  section: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Mirrors the navigation proposed in the project brief. */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Discover",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard, section: "Dashboard" },
      { to: "/library", label: "Game Library", icon: Library, section: "Game Library" },
    ],
  },
  {
    label: "Track",
    items: [
      { to: "/hunting", label: "Achievement Hunting", icon: Target, section: "Achievement Hunting" },
      { to: "/tracking", label: "Live Tracking", icon: Activity, section: "Live Tracking" },
    ],
  },
  {
    label: "Complete",
    items: [
      { to: "/statistics", label: "Statistics", icon: ChartColumn, section: "Statistics" },
      { to: "/wishlist", label: "Wishlist", icon: Star, section: "Wishlist" },
      { to: "/history", label: "History", icon: History, section: "History" },
    ],
  },
  {
    label: "System",
    items: [
      { to: "/profile", label: "Steam Profile", icon: UserRound, section: "Steam Profile" },
      { to: "/settings", label: "Settings", icon: Settings, section: "Settings" },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

export function findNavItem(pathname: string): NavItem | undefined {
  return ALL_ITEMS.find((item) =>
    item.to === "/" ? pathname === "/" : pathname === item.to || pathname.startsWith(`${item.to}/`),
  );
}

/** Human label for the current location, including detail routes not in the rail. */
export function sectionLabel(pathname: string): string {
  const item = findNavItem(pathname);
  if (item) {
    return item.section;
  }
  if (pathname.startsWith("/games/")) {
    return pathname.endsWith("/achievements") ? "Achievement Explorer" : "Game Details";
  }
  return "Not found";
}
