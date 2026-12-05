import { PlannedNotice } from "../../components/PlannedNotice";
import { Screen } from "../../components/Screen";
import { SystemStatusCard } from "./SystemStatusCard";

export function DashboardScreen() {
  return (
    <Screen
      eyebrow="Overview"
      title="Dashboard"
      description="Progress across everything you play: what is close to completion, what you last worked on, and which games deserve the next session."
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <PlannedNotice
          milestone="M2"
          detail="Recent activity, near-completion games, pinned targets and a 30-day completion trend will live here. They will be built against fixtures marked as demo data, then wired to real Steam data in M4."
        />
        <SystemStatusCard />
      </div>
    </Screen>
  );
}
