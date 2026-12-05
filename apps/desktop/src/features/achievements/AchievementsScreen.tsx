import { useParams } from "react-router-dom";

import { PlannedNotice } from "../../components/PlannedNotice";
import { Screen } from "../../components/Screen";
import { Badge } from "../../components/ui/badge";

export function AchievementsScreen() {
  const { appid } = useParams<{ appid: string }>();

  return (
    <Screen
      eyebrow="Discover"
      title="Achievement Explorer"
      description="Every achievement a game defines: name, description, icon, hidden state, unlock state, unlock date where Steam supplies it, and global rarity where available."
    >
      <div className="flex items-center gap-2">
        <Badge tone="neutral">AppID</Badge>
        <span className="font-mono text-xs text-ink-dim">{appid ?? "unknown"}</span>
        <Badge tone="manual">No progress counters yet</Badge>
      </div>
      <PlannedNotice
        milestone="M2 · data in M4"
        detail="Filters for locked, unlocked, hidden, rare and tracked. Achievements with no available progress counter are labelled explicitly rather than shown as zero percent."
      />
    </Screen>
  );
}
