import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./app/App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { reportFrontendError } from "./services/diagnostics";
import { applyAppearance, useAppearanceStore } from "./stores/appearance";
import "./styles/globals.css";

// Apply the saved theme before the first paint to avoid a flash of defaults.
applyAppearance(useAppearanceStore.getState());

// Uncaught errors and rejected promises are logged before they can be lost.
window.addEventListener("error", (event) => {
  void reportFrontendError(
    event.message,
    event.error instanceof Error ? event.error.stack : null,
  );
});

window.addEventListener("unhandledrejection", (event) => {
  const reason = event.reason as { message?: string; stack?: string } | undefined;
  void reportFrontendError(
    String(reason?.message ?? event.reason),
    reason?.stack ?? null,
  );
});

const container = document.getElementById("root");

if (!container) {
  throw new Error("Seikai could not find its root element (#root).");
}

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
