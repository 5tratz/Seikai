import { PlannedNotice } from "../../components/PlannedNotice";
import { Screen } from "../../components/Screen";

export function LiveTrackingScreen() {
  return (
    <Screen
      eyebrow="Track"
      title="Live Tracking"
      description="Detects the Steam game you are running, follows your pinned achievements, and records sessions — with progress only where a supported data source actually exists."
    >
      <PlannedNotice
        milestone="M5 · adapter in M6"
        detail="Game detection via the Steam registry with a process-based fallback, a modular Rust tracking engine, and session history. Progress appears only from a declared source: Steam stats, a supported local data file, or a manual counter. There is no fabricated progress."
      />
    </Screen>
  );
}
