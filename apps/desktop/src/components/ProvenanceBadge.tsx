import { ShieldCheck } from "lucide-react";

import { Badge } from "./ui/badge";

/**
 * Explains where a progress value came from. Steam unlock state is the only
 * verified source Seikai has today; manual counters arrive in M7.
 */
export function ProvenanceBadge({ source }: { source: "steam" | "manual" | "demo" }) {
  if (source === "steam") {
    return (
      <Badge tone="verified">
        <ShieldCheck className="size-3" aria-hidden="true" />
        Steam verified
      </Badge>
    );
  }

  if (source === "manual") {
    return <Badge tone="manual">Manual</Badge>;
  }

  return <Badge tone="accent">Demo data</Badge>;
}
