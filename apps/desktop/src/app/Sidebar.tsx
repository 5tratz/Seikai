import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { NavLink } from "react-router-dom";

import { SafeImage } from "../components/SafeImage";
import { cn } from "../lib/cn";
import { useAccount } from "../hooks/useAccount";
import { useT } from "../i18n/useT";
import { getAppInfo } from "../services/system";
import { useUiStore } from "../stores/ui";
import { LogoMark } from "./LogoMark";
import { NAV_GROUPS } from "./navigation";

export function Sidebar() {
  const t = useT();
  const collapsed = useUiStore((state) => state.sidebarCollapsed);
  const toggle = useUiStore((state) => state.toggleSidebar);

  const appInfo = useQuery({
    queryKey: ["app-info"],
    queryFn: getAppInfo,
    staleTime: Infinity,
  });

  return (
    <aside
      className={cn(
        "relative flex shrink-0 flex-col border-r border-line bg-surface-1/50 transition-[width] duration-200 ease-out",
        collapsed ? "w-[68px]" : "w-[248px]",
      )}
    >
      <button
        type="button"
        onClick={toggle}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        aria-expanded={!collapsed}
        className="absolute top-[74px] -right-3 z-20 flex size-6 items-center justify-center rounded-full border border-line bg-surface-2 text-ink-faint shadow-[0_4px_12px_rgba(0,0,0,0.45)] transition-colors hover:border-line-strong hover:text-ink"
      >
        {collapsed ? (
          <ChevronRight className="size-3.5" aria-hidden="true" />
        ) : (
          <ChevronLeft className="size-3.5" aria-hidden="true" />
        )}
      </button>

      <div
        className={cn(
          "flex items-center gap-3 pt-5 pb-6",
          collapsed ? "justify-center px-0" : "px-5",
        )}
      >
        <LogoMark className="size-8 shrink-0" />
        {collapsed ? null : (
          <div className="min-w-0">
            <p className="text-[13px] leading-none font-semibold tracking-[0.18em] text-ink">
              SEIKAI
            </p>
            <p className="mt-1.5 truncate text-[11px] leading-none text-ink-faint">
              {t("app.tagline")}
            </p>
            <p
              className="tabular mt-1.5 text-[9px] leading-none text-ink-faint/60"
              title={appInfo.data ? `Seikai ${appInfo.data.version}` : undefined}
            >
              v{appInfo.data?.version ?? "0.0.1"}
            </p>
          </div>
        )}
      </div>

      <nav
        aria-label="Main"
        className={cn("min-h-0 flex-1 overflow-y-auto pb-4", collapsed ? "px-2" : "px-3")}
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.labelKey} className="mb-5 last:mb-0">
            {collapsed ? (
              <div aria-hidden="true" className="mx-2 mb-2 h-px bg-line" />
            ) : (
              <p className="px-2 pb-2 text-[10px] font-semibold tracking-[0.16em] text-ink-faint uppercase">
                {t(group.labelKey)}
              </p>
            )}

            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === "/"}
                      title={collapsed ? t(item.labelKey) : undefined}
                      className={cn(
                        "group relative flex items-center gap-2.5 rounded-lg text-[13px] transition-colors",
                        "text-ink-dim hover:bg-surface-2 hover:text-ink",
                        collapsed ? "justify-center px-0 py-2.5" : "px-2.5 py-2",
                      )}
                    >
                      {({ isActive }) => (
                        <>
                          <span
                            aria-hidden="true"
                            className={cn(
                              "absolute left-0 h-4 w-[2px] rounded-full bg-accent transition-opacity",
                              isActive ? "opacity-100" : "opacity-0",
                            )}
                          />
                          <Icon
                            aria-hidden="true"
                            className={cn(
                              "size-4 shrink-0 transition-colors",
                              isActive
                                ? "text-accent-bright"
                                : "text-ink-faint group-hover:text-ink-dim",
                            )}
                          />
                          {collapsed ? null : (
                            <span
                              className={cn("truncate", isActive && "font-medium text-ink")}
                            >
                              {t(item.labelKey)}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className={cn("border-t border-line py-3", collapsed ? "px-2" : "px-3")}>
        <AccountFooter collapsed={collapsed} />
      </div>
    </aside>
  );
}

function AccountFooter({ collapsed }: { collapsed: boolean }) {
  const account = useAccount();
  const profile = account.data?.account;

  if (!profile) {
    return null;
  }

  return (
    <NavLink
      to="/profile"
      title={collapsed ? profile.personaName : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-lg py-1.5 transition-colors hover:bg-surface-2",
        collapsed ? "justify-center px-0" : "px-1",
      )}
    >
      <SafeImage
        src={profile.avatarUrl}
        className="size-7 shrink-0 rounded-full border border-line object-cover"
        fallbackClassName="rounded-full"
      />
      {collapsed ? null : (
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-medium text-ink">{profile.personaName}</p>
          <p className="truncate text-[10px] text-ink-faint">Steam profile</p>
        </div>
      )}
    </NavLink>
  );
}
