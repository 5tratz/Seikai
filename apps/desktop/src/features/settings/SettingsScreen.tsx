import { KeyRound, Loader2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { ErrorPanel } from "../../components/ErrorPanel";
import { Screen } from "../../components/Screen";
import { useAccount } from "../../hooks/useAccount";
import { describeError } from "../../services/system";
import { linkAccount, syncLibrary } from "../../services/steam";

export function SettingsScreen() {
  const account = useAccount();
  const queryClient = useQueryClient();
  const [apiKey, setApiKey] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const profile = account.data?.account;
  const identifier = profile?.profileUrl ?? profile?.steamid64 ?? "";

  const replaceKey = useMutation({
    mutationFn: async () => {
      await linkAccount(apiKey, identifier);
      return syncLibrary();
    },
    onSuccess: async (result) => {
      setApiKey("");
      setMessage(`Steam accepted the new key and returned ${result.games} games.`);
      await queryClient.invalidateQueries();
    },
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!apiKey.trim() || !identifier) return;
    setMessage(null);
    replaceKey.mutate();
  }

  return (
    <Screen
      eyebrow="System"
      title="Settings"
      description="Connection details and local data controls. Tracking preferences, notifications and the overlay arrive in later milestones."
    >
      <section className="rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5">
        <div className="flex items-center gap-2">
          <KeyRound className="size-4 text-ink-faint" aria-hidden="true" />
          <h2 className="text-sm font-medium text-ink">Replace your Steam API key</h2>
        </div>
        <p className="mt-2 max-w-2xl text-xs leading-relaxed text-ink-dim">
          Keys expire if you revoke them on Steam. Replacing it keeps your cached history and only
          updates the credential in Windows Credential Manager.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-wrap items-end gap-2">
          <label className="min-w-[260px] flex-1">
            <span className="text-[11px] text-ink-faint">New API key</span>
            <input
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="32 characters"
              className="mt-1 w-full rounded-lg border border-line bg-surface-1 px-3 py-2 font-mono text-[12px] text-ink placeholder:text-ink-faint/70 focus:border-accent/60 focus:outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={!apiKey.trim() || !identifier || replaceKey.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent-bright disabled:cursor-not-allowed disabled:opacity-50"
          >
            {replaceKey.isPending ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : null}
            Save key
          </button>
        </form>

        {identifier ? (
          <p className="mt-2 text-[11px] text-ink-faint">
            Validated against <span className="font-mono">{identifier}</span>
          </p>
        ) : null}

        {message ? (
          <p className="mt-3 text-xs text-verified" role="status">
            {message}
          </p>
        ) : null}

        {replaceKey.error ? <ErrorPanel message={describeError(replaceKey.error)} /> : null}
      </section>

      <section className="rounded-[var(--radius-card)] border border-line bg-surface-1/40 p-5">
        <h2 className="text-sm font-medium text-ink">Not implemented yet</h2>
        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink-dim">
          <li>Polling cadence and API budget controls — M5</li>
          <li>Notification rules — M8</li>
          <li>Overlay position, size and opacity — M8</li>
          <li>Retention limits and data export — M9</li>
        </ul>
      </section>
    </Screen>
  );
}
