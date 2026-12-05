import { Component, type ErrorInfo, type ReactNode } from "react";

import { reportFrontendError } from "../services/diagnostics";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Catches render failures so the window shows an explanation instead of a blank
 * screen, and writes the details to the same log file as native errors.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    void reportFrontendError(
      error.message,
      `${error.stack ?? ""}\n${info.componentStack ?? ""}`,
    );
  }

  render() {
    if (!this.state.error) {
      return this.props.children;
    }

    return (
      <div className="app-backdrop flex min-h-full items-center justify-center p-8">
        <div className="w-full max-w-md rounded-[var(--radius-card)] border border-danger/30 bg-surface-1 p-6">
          <h1 className="text-base font-semibold text-ink">Seikai hit an error</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-dim">
            The interface stopped unexpectedly. The details were written to the log file, which you
            can find in Settings under Diagnostics.
          </p>

          <pre className="mt-3 max-h-32 overflow-auto rounded-md border border-line bg-surface-0 p-3 font-mono text-[11px] text-ink-faint">
            {this.state.error.message}
          </pre>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent-bright"
          >
            Reload Seikai
          </button>
        </div>
      </div>
    );
  }
}
