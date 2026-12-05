import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Star, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";

import { EmptyState } from "../../components/EmptyState";
import { ErrorPanel } from "../../components/ErrorPanel";
import { Screen } from "../../components/Screen";
import { SafeImage } from "../../components/SafeImage";
import { Badge } from "../../components/ui/badge";
import { formatDate } from "../../lib/format";
import { describeError } from "../../services/system";
import { getWishlist, removeFromWishlist } from "../../services/app";

export function WishlistScreen() {
  const queryClient = useQueryClient();
  const wishlist = useQuery({ queryKey: ["wishlist"], queryFn: getWishlist });

  const remove = useMutation({
    mutationFn: (appid: number) => removeFromWishlist(appid),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["wishlist"] });
    },
  });

  const items = wishlist.data ?? [];

  return (
    <Screen
      eyebrow="Complete"
      title="Wishlist"
      description="Games you mean to get to. Kept locally and privately - there is no Steam wishlist sync, and nothing here is uploaded."
    >
      {wishlist.error ? (
        <ErrorPanel
          message={describeError(wishlist.error)}
          onRetry={() => void wishlist.refetch()}
        />
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          icon={Star}
          title="Your wishlist is empty"
          description="Add a game from its page in the library to keep it on the list. Useful for a backlog you actually intend to finish."
        >
          <Link
            to="/library"
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent-bright"
          >
            Browse your library
          </Link>
        </EmptyState>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <article
              key={item.appid}
              className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface-1/70"
            >
              <div className="aspect-[460/215] w-full overflow-hidden">
                <SafeImage
                  src={item.headerUrl}
                  className="h-full w-full object-cover object-center opacity-80"
                  fallbackClassName="h-full w-full border-0"
                />
              </div>
              <div className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/games/${item.appid}`}
                    className="min-w-0 text-[13px] font-medium text-ink hover:underline"
                  >
                    {item.name}
                  </Link>
                  <button
                    type="button"
                    onClick={() => remove.mutate(item.appid)}
                    disabled={remove.isPending}
                    aria-label={`Remove ${item.name} from the wishlist`}
                    className="rounded border border-line p-1 text-ink-faint transition-colors hover:bg-surface-2 hover:text-danger disabled:opacity-50"
                  >
                    <Trash2 className="size-3" aria-hidden="true" />
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-ink-faint">Added {formatDate(item.addedAt)}</p>
                {item.note ? (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-ink-dim">{item.note}</p>
                ) : null}
                {item.isOwned ? (
                  <Badge tone="neutral" className="mt-2">
                    In your library
                  </Badge>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </Screen>
  );
}
