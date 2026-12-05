import { PlannedNotice } from "../../components/PlannedNotice";
import { Screen } from "../../components/Screen";

export function HistoryScreen() {
  return (
    <Screen
      eyebrow="Complete"
      title="History"
      description="A record of what actually happened: unlocks, sessions, milestones and progress snapshots, kept locally so it survives Steam-side changes."
    >
      <PlannedNotice
        milestone="M9 · recording in M5"
        detail="A timeline of unlock events and game sessions, filterable by game and date. Steam only reports that an achievement is unlocked, so the event time records when Seikai observed it — labelled honestly."
      />
    </Screen>
  );
}
