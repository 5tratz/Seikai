import { useEffect, useState, type ReactNode } from "react";

import { cn } from "../lib/cn";

export interface SafeImageProps {
  src: string | null | undefined;
  /** Tried when `src` fails, e.g. a wide hero falling back to the smaller header. */
  fallbackSrc?: string | null;
  alt?: string;
  className?: string;
  /** Rendered instead of the image when every source fails. */
  fallbackClassName?: string;
  /** Shown inside the placeholder tile, so a missing asset still looks deliberate. */
  fallbackContent?: ReactNode;
}

/**
 * Image with a graceful fallback chain.
 *
 * Steam's CDNs occasionally 404 an asset, and hero art is not published for
 * every title. A broken-image glyph in the middle of a card looks like a bug in
 * Seikai, so a failed load degrades to a neutral tile.
 */
export function SafeImage({
  src,
  fallbackSrc,
  alt = "",
  className,
  fallbackClassName,
  fallbackContent,
}: SafeImageProps) {
  const sources = [src, fallbackSrc].filter((value): value is string => Boolean(value));

  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setIndex(0);
    setFailed(false);
  }, [src, fallbackSrc]);

  const current = sources[index];

  if (!current || failed) {
    return (
      <div
        aria-hidden="true"
        className={cn(
          "flex items-center justify-center border border-line bg-surface-3",
          className,
          fallbackClassName,
        )}
      >
        {fallbackContent}
      </div>
    );
  }

  return (
    <img
      src={current}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => {
        if (index + 1 < sources.length) {
          setIndex(index + 1);
        } else {
          setFailed(true);
        }
      }}
      className={cn(className)}
    />
  );
}
