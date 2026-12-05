import { PlannedNotice } from "../../components/PlannedNotice";
import { Screen } from "../../components/Screen";

export function SettingsScreen() {
  return (
    <Screen
      eyebrow="System"
      title="Settings"
      description="Preferences for tracking cadence, notifications, overlay appearance, data retention and privacy."
    >
      <PlannedNotice
        milestone="M8"
        detail="Polling cadence and API budget, notification rules, overlay position and opacity, retention limits, a data export, and a single action that deletes every local record."
      />
    </Screen>
  );
}
