import { NavLink } from "react-router-dom";

import { cn } from "../lib/cn";
import { useAccount } from "../hooks/useAccount";
import { LogoMark } from "./LogoMark";
import { NAV_GROUPS } from "./navigation";

export function Sidebar() {
  return (
    <aside className="flex w-[248px] shrink-0 flex-col border-r border-line bg-surface-1/50">
      <div className="flex items-center gap-3 px-5 pt-6 pb-7">
        <LogoMark className="size-8 shrink-0" />
        <div className="min-w-0">
          <p className="text-[13px] leading-none font-semibold tracking-[0.18em] text-ink">
            SEIKAI
          </p>
          <p className="mt-1.5 truncate text-[11px] leading-none text-ink-faint">
            Achievement companion
          </p>
        </div>
      </div>

      <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-6 last:mb-0">
            <p className="px-2 pb-2 text-[10px] font-semibold tracking-[0.16em] text-ink-faint uppercase">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === "/"}
                      className={cn(
                        "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors",
                        "hover:bg-surface-2 hover:text-ink",
                        "text-ink-dim",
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
                          <span className={cn("truncate", isActive && "font-medium text-ink")}>
                            {item.label}
                          </span>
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

      <div className="border-t border-line px-3 py-3">
        <AccountFooter />
      </div>
    </aside>
  );
}

function AccountFooter() {
  const account = useAccount();
  const profile = account.data?.account;

  if (!profile) {
    return (
      <p className="px-2 text-[10px] leading-relaxed text-ink-faint/70">
        Not affiliated with Valve.
      </p>
    );
  }

  return (
    <>
      <NavLink
        to="/profile"
        className="flex items-center gap-2.5 rounded-lg px-1 py-1.5 transition-colors hover:bg-surface-2"
      >
        {profile.avatarUrl ? (
          <img
            src={profile.avatarUrl}
            alt=""
            width={28}
            height={28}
            className="size-7 shrink-0 rounded-full border border-line"
          />
        ) : (
          <div className="size-7 shrink-0 rounded-full border border-line bg-surface-3" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-medium text-ink">{profile.personaName}</p>
          <p className="truncate text-[10px] text-ink-faint">Steam profile</p>
        </div>
      </NavLink>
      <p className="mt-1.5 px-1 text-[10px] leading-relaxed text-ink-faint/60">
        Not affiliated with Valve.
      </p>
    </>
  );
}
