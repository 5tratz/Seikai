import { ShieldCheck } from "lucide-react";

import { Badge } from "./ui/badge";

/**
 * Explains where a progress value came from. Steam unlock state is verified;
 * values read from a game's own save file are detected; anything typed by the
 * user is manual.
 */
export function ProvenanceBadge({ source }: { source: "steam" | "local" | "manual" | "demo" }) {
  if (source === "steam") {
    return (
      <Badge tone="verified">
        <ShieldCheck className="size-3" aria-hidden="true" />
        Steam verified
      </Badge>
    );
  }

  if (source === "local") {
    return <Badge tone="detected">Detected (local save)</Badge>;
  }

  if (source === "manual") {
    return <Badge tone="manual">Manual</Badge>;
  }

  return <Badge tone="accent">Demo data</Badge>;
}
