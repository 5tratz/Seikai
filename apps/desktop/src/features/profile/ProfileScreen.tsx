import { PlannedNotice } from "../../components/PlannedNotice";
import { Screen } from "../../components/Screen";

export function ProfileScreen() {
  return (
    <Screen
      eyebrow="System"
      title="Steam Profile"
      description="The account Seikai is linked to: verified SteamID64, persona, avatar, visibility, and what that visibility allows Seikai to read."
    >
      <PlannedNotice
        milestone="M3 · data in M4"
        detail="Sign-in uses Steam OpenID and is verified server-side; Seikai never sees your Steam password. Private or friends-only game details are shown as a capability state with a clear explanation of what is unavailable."
      />
    </Screen>
  );
}
