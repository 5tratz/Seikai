import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Library, Loader2, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { EmptyState } from "../../components/EmptyState";
import { ErrorPanel } from "../../components/ErrorPanel";
import { Screen } from "../../components/Screen";
import { Select } from "../../components/ui/select";
import { formatCount } from "../../lib/format";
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

/** Cards are rendered in pages; a 1000+ game library is not all inserted at once. */
const PAGE_SIZE = 120;

export function LibraryScreen() {
  const [params] = useSearchParams();
  const search = params.get("q") ?? "";

  const [sort, setSort] = useState<LibrarySort>("recent");
  const [filter, setFilter] = useState<LibraryFilter>("all");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const queryClient = useQueryClient();

  // A new search starts from the first page again.
  useEffect(() => {
    setLimit(PAGE_SIZE);
  }, [search, sort, filter]);

  const library = useQuery({
    queryKey: ["library", search, sort, filter],
    queryFn: () => getLibrary(search, sort, filter),
  });

  const sync = useMutation({
    mutationFn: syncLibrary,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["library"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["account"] });
      setLimit(PAGE_SIZE);
    },
  });

  const games = library.data ?? [];
  const visible = games.slice(0, limit);

  return (
    <Screen
      eyebrow="Discover"
      title="Game Library"
      description="Everything Seikai can read from your Steam profile. Completion appears once a game's achievement list has been read; until then it is shown as unknown, never as zero."
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <Select
          value={sort}
          options={SORTS.map((option) => ({ value: option.value, label: option.label }))}
          onChange={(next) => setSort(next as LibrarySort)}
          ariaLabel="Sort by"
          className="w-[168px]"
        />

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
          {sync.isPending ? "Refreshing..." : "Refresh library"}
        </button>

        <div className="ml-auto flex items-center gap-2.5 rounded-xl border border-line bg-surface-1/50 px-3 py-1.5">
          <span className="flex size-7 items-center justify-center rounded-lg bg-accent-soft text-accent-bright">
            <Library className="size-3.5" aria-hidden="true" />
          </span>

          <span className="leading-tight">
            <span className="tabular block text-[15px] font-semibold text-ink">
              {formatCount(games.length)}
            </span>
            <span className="block text-[9px] tracking-wide text-ink-faint uppercase">
              {search ? "matching" : games.length === 1 ? "game" : "games"}
            </span>
          </span>

          {search ? (
            <span className="max-w-[150px] truncate rounded-md bg-surface-2 px-1.5 py-0.5 text-[10px] text-ink-dim">
              {search}
            </span>
          ) : null}
        </div>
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
      </div>

      {sync.error ? <ErrorPanel message={describeError(sync.error)} /> : null}

      {sync.data && !sync.isPending ? (
        <p className="text-[11px] text-verified" role="status">
          Imported {formatCount(sync.data.games)} games in a single Steam request.
        </p>
      ) : null}

      {library.isPending ? (
        <p className="text-sm text-ink-faint">Reading your library...</p>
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
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((game) => (
              <div key={game.appid} className="cv-auto">
                <GameCard game={game} />
              </div>
            ))}
          </div>

          {games.length > limit ? (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setLimit((current) => current + PAGE_SIZE)}
                className="rounded-lg border border-line-strong px-4 py-2 text-xs text-ink transition-colors hover:bg-surface-2"
              >
                Show more ({formatCount(games.length - limit)} remaining)
              </button>
            </div>
          ) : null}
        </>
      )}

      {sync.isPending ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reading your library"
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-0/80 backdrop-blur-sm"
        >
          <div className="w-[400px] rounded-[var(--radius-card)] border border-line bg-surface-1 p-6 text-center shadow-2xl">
            <Loader2 className="mx-auto size-6 animate-spin text-accent" aria-hidden="true" />
            <p className="mt-4 text-sm font-medium text-ink">Reading your library</p>
            <p className="mt-2 text-xs leading-relaxed text-ink-dim">
              This is a single request to Steam, no matter how many games you own, and Seikai never
              checks games one at a time. Everything is stored locally afterwards.
            </p>
          </div>
        </div>
      ) : null}
    </Screen>
  );
}
