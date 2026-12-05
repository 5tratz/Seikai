import { PlannedNotice } from "../../components/PlannedNotice";
import { Screen } from "../../components/Screen";

export function HuntingScreen() {
  return (
    <Screen
      eyebrow="Track"
      title="Achievement Hunting"
      description="A focused workspace for the achievements you are chasing right now: pinned goals, what remains, recent wins and notes."
    >
      <PlannedNotice
        milestone="M7 · data in M4"
        detail="Pin up to a handful of achievements per game, see the remaining objective, add personal notes, and use manual counters where a game exposes no automatic progress. Every value carries a provenance badge."
      />
    </Screen>
  );
}
