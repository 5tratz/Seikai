import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { isTauriRuntime } from "../services/system";

/**
 * Bridges the Rust tracking engine into the query cache.
 *
 * The engine is the source of truth for session state; this only invalidates the
 * queries that display it. Nothing here computes progress.
 */
export function useTrackingEvents() {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isTauriRuntime()) {
      return;
    }

    let unlisten: UnlistenFn[] = [];
    let cancelled = false;

    void Promise.all([
      listen("tracking://state", () => {
        void queryClient.invalidateQueries({ queryKey: ["tracking"] });
      }),
      listen("tracking://session-started", () => {
        void queryClient.invalidateQueries({ queryKey: ["tracking"] });
        void queryClient.invalidateQueries({ queryKey: ["history"] });
      }),
      listen("tracking://session-ended", () => {
        void queryClient.invalidateQueries({ queryKey: ["tracking"] });
        void queryClient.invalidateQueries({ queryKey: ["sessions"] });
        void queryClient.invalidateQueries({ queryKey: ["history"] });
      }),
      listen("tracking://unlock", () => {
        void queryClient.invalidateQueries();
      }),
      listen("tracking://engine-error", (event) => {
        console.warn("tracking engine reported an error", event.payload);
      }),
    ]).then((fns) => {
      if (cancelled) {
        fns.forEach((fn) => fn());
      } else {
        unlisten = fns;
      }
    });

    return () => {
      cancelled = true;
      unlisten.forEach((fn) => fn());
    };
  }, [queryClient]);
}
