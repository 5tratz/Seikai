import { ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Floating "back to top" control for long lists, such as a game with hundreds of
 * achievements. It finds the app's scrolling <main> and appears once the reader is
 * well past the first screen.
 */
export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const container = document.querySelector("main");

    if (!container) {
      return;
    }

    const onScroll = () => {
      setVisible(container.scrollTop > 640);
    };

    onScroll();
    container.addEventListener("scroll", onScroll, { passive: true });

    return () => container.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => {
        document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" });
      }}
      title="Back to top"
      aria-label="Back to top"
      className="fixed top-1/2 right-4 z-50 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-line-strong bg-surface-1/90 text-ink shadow-[0_10px_28px_rgba(0,0,0,0.45)] backdrop-blur transition-colors hover:border-accent/50 hover:bg-surface-2"
    >
      <ArrowUp className="size-4" aria-hidden="true" />
    </button>
  );
}
