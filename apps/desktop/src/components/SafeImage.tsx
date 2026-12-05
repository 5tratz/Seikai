import { useState } from "react";

import { cn } from "../lib/cn";

export interface SafeImageProps {
  src: string | null | undefined;
  alt?: string;
  className?: string;
  /** Rendered instead of the image when it is missing or fails to load. */
  fallbackClassName?: string;
}

/**
 * Image with a graceful fallback.
 *
 * Steam's CDNs occasionally 404 an icon, and some avatars point at hosts that
 * are not reachable. A broken-image glyph in the middle of an achievement list
 * looks like a bug in Seikai, so a failed load degrades to a neutral tile.
 */
export function SafeImage({ src, alt = "", className, fallbackClassName }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        aria-hidden="true"
        className={cn("border border-line bg-surface-3", className, fallbackClassName)}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={cn(className)}
    />
  );
}
