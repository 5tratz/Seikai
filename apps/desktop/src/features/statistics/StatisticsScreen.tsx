import { PlannedNotice } from "../../components/PlannedNotice";
import { Screen } from "../../components/Screen";

export function StatisticsScreen() {
  return (
    <Screen
      eyebrow="Complete"
      title="Statistics"
      description="How your collection is actually going: unlocked achievements, completed games, completion percentages, rarest unlocks and progress over time."
    >
      <PlannedNotice
        milestone="M9 · data in M4"
        detail="Completion distribution, rarest achievements (by global unlock percentage), playtime versus completion, and a history-based trend. Charts are generated from your local database, not estimated."
      />
    </Screen>
  );
}
