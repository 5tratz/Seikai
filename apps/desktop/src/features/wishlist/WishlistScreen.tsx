import { PlannedNotice } from "../../components/PlannedNotice";
import { Screen } from "../../components/Screen";

export function WishlistScreen() {
  return (
    <Screen
      eyebrow="Complete"
      title="Wishlist"
      description="Games you intend to play or finish, kept locally, so the backlog you care about is not buried in a 900-game library."
    >
      <PlannedNotice
        milestone="M7"
        detail="Local, private and simple: add a game, optionally note why, and let the dashboard surface it. No Steam wishlist sync is planned."
      />
    </Screen>
  );
}
