import { Link } from "react-router-dom";

import { Screen } from "../../components/Screen";

export function NotFoundScreen() {
  return (
    <Screen
      eyebrow="Not found"
      title="This screen does not exist"
      description="The route you followed is not part of Seikai."
    >
      <Link
        to="/"
        className="inline-flex h-9 items-center rounded-lg border border-line-strong px-3 text-xs text-ink transition-colors hover:bg-surface-2"
      >
        Back to the dashboard
      </Link>
    </Screen>
  );
}
