import { useParams } from "react-router-dom";

import { PlannedNotice } from "../../components/PlannedNotice";
import { Screen } from "../../components/Screen";
import { Badge } from "../../components/ui/badge";

export function GameDetailsScreen() {
  const { appid } = useParams<{ appid: string }>();

  return (
    <Screen
      eyebrow="Discover"
      title="Game Details"
      description="One game: artwork and metadata, achievement completion, playtime, and the entry point to its achievement explorer."
    >
      <div className="flex items-center gap-2">
        <Badge tone="neutral">AppID</Badge>
        <span className="font-mono text-xs text-ink-dim">{appid ?? "unknown"}</span>
      </div>
      <PlannedNotice
        milestone="M2 · data in M4"
        detail="Hero artwork, completion ring, remaining achievements and a per-game session history. This route is reachable from the library once that exists."
      />
    </Screen>
  );
}
