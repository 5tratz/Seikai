import { PlannedNotice } from "../../components/PlannedNotice";
import { Screen } from "../../components/Screen";

export function LibraryScreen() {
  return (
    <Screen
      eyebrow="Discover"
      title="Game Library"
      description="Every Steam game you own, with artwork, playtime, achievement totals and completion state — searchable, sortable and filterable."
    >
      <PlannedNotice
        milestone="M2 · data in M4"
        detail="A virtualised grid of game cards, with filters for installed, completed, unfinished, no achievements and played-never. Library data comes from the Steam Web API, so unreadable or private libraries are handled as a normal state, not an error."
      />
    </Screen>
  );
}
