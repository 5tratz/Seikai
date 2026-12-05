import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Library, Loader2, RefreshCw, Search } from "lucide-react";
import { useState } from "react";

import { EmptyState } from "../../components/EmptyState";
import { ErrorPanel } from "../../components/ErrorPanel";
import { Screen } from "../../components/Screen";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { describeError } from "../../services/system";
import { getLibrary, syncLibrary } from "../../services/steam";
import type { LibraryFilter, LibrarySort } from "../../types/steam";
import { GameCard } from "./GameCard";

const SORTS: { value: LibrarySort; label: string }[] = [
  { value: "recent", label: "Recently played" },
  { value: "playtime", label: "Most played" },
  { value: "name", label: "Name" },
  { value: "completion", label: "Completion" },
  { value: "unplayed", label: "Least played" },
];

const FILTERS: { value: LibraryFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "incomplete", label: "Incomplete" },
  { value: "perfect", label: "Completed" },
  { value: "unplayed", label: "Unplayed" },
  { value: "no_achievements", label: "No achievements" },
];

export function LibraryScreen() {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<LibrarySort>("recent");
  const [filter, setFilter] = useState<LibraryFilter>("all");
  const debouncedSearch = useDebouncedValue(search);
  const queryClient = useQueryClient();

  const library = useQuery({
    queryKey: ["library", debouncedSearch, sort, filter],
    queryFn: () => getLibrary(debouncedSearch, sort, filter),
  });

  const sync = useMutation({
    mutationFn: syncLibrary,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["library"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["account"] });
    },
  });

  const games = library.data ?? [];

  return (
    <Screen
      eyebrow="Discover"
      title="Game Library"
      description="Everything Seikai can read from your Steam profile. Completion appears once a game's achievement list has been read; until then it is shown as unknown, never as zero."
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[240px] flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-ink-faint"
            aria-hidden="true"
          />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search your library"
            aria-label="Search your library"
            className="w-full rounded-lg border border-line bg-surface-1 py-2 pr-3 pl-9 text-sm text-ink placeholder:text-ink-faint/70 focus:border-accent/60 focus:outline-none"
          />
        </div>

        <select
          value={sort}
          onChange={(event) => setSort(event.target.value as LibrarySort)}
          aria-label="Sort by"
          className="rounded-lg border border-line bg-surface-1 px-3 py-2 text-xs text-ink focus:border-accent/60 focus:outline-none"
        >
          {SORTS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => sync.mutate()}
          disabled={sync.isPending}
          className="inline-flex items-center gap-2 rounded-lg border border-line-strong px-3 py-2 text-xs text-ink transition-colors hover:bg-surface-2 disabled:opacity-60"
        >
          {sync.isPending ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="size-3.5" aria-hidden="true" />
          )}
          {sync.isPending ? "Refreshing…" : "Refresh library"}
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((option) => {
          const active = filter === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setFilter(option.value)}
              aria-pressed={active}
              className={
                active
                  ? "rounded-full border border-accent/40 bg-accent-soft px-3 py-1 text-[11px] font-medium text-accent-bright"
                  : "rounded-full border border-line px-3 py-1 text-[11px] text-ink-dim transition-colors hover:bg-surface-2 hover:text-ink"
              }
            >
              {option.label}
            </button>
          );
        })}
        <span className="tabular ml-auto self-center text-[11px] text-ink-faint">
          {games.length} {games.length === 1 ? "game" : "games"}
        </span>
      </div>

      {sync.error ? <ErrorPanel message={describeError(sync.error)} /> : null}

      {library.isPending ? (
        <p className="text-sm text-ink-faint">Reading your library…</p>
      ) : library.error ? (
        <ErrorPanel
          message={describeError(library.error)}
          onRetry={() => void library.refetch()}
        />
      ) : games.length === 0 ? (
        <EmptyState
          icon={Library}
          title={search ? "No games match that search" : "No games in the cache yet"}
          description={
            search
              ? "Try a shorter search, or clear the filters."
              : "Refresh to read your library from Steam. If it stays empty, check that Game details is set to Public in your Steam privacy settings."
          }
        >
          <button
            type="button"
            onClick={() => sync.mutate()}
            disabled={sync.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent-bright disabled:opacity-60"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Refresh library
          </button>
        </EmptyState>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {games.map((game) => (
            <GameCard key={game.appid} game={game} />
          ))}
        </div>
      )}
    </Screen>
  );
}
