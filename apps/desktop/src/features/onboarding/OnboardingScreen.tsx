import { ArrowRight, KeyRound, Loader2, ShieldCheck, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { LogoMark } from "../../app/LogoMark";
import { ErrorPanel } from "../../components/ErrorPanel";
import { Badge } from "../../components/ui/badge";
import { ACCOUNT_KEY } from "../../hooks/useAccount";
import { describeError } from "../../services/system";
import { linkAccount, syncLibrary } from "../../services/steam";

const API_KEY_URL = "https://steamcommunity.com/dev/apikey";

export function OnboardingScreen() {
  const [profile, setProfile] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const canSubmit = profile.trim().length > 0 && apiKey.trim().length > 0 && !busy;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;

    setBusy(true);
    setError(null);
    setWarning(null);
    setStatus("Verifying your Steam account…");

    try {
      await linkAccount(apiKey.trim(), profile.trim());
      await queryClient.invalidateQueries({ queryKey: ACCOUNT_KEY });
    } catch (linkError) {
      setError(describeError(linkError));
      setStatus(null);
      setBusy(false);
      return;
    }

    setStatus("Reading your library from Steam…");
    try {
      const result = await syncLibrary();
      await queryClient.invalidateQueries();
      navigate("/library", { replace: true });
      setStatus(`Imported ${result.games} games.`);
    } catch (syncError) {
      // The account is linked; only the library read failed (usually privacy).
      await queryClient.invalidateQueries({ queryKey: ACCOUNT_KEY });
      setWarning(describeError(syncError));
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app-backdrop flex min-h-full items-center justify-center overflow-y-auto px-6 py-12">
      <div className="w-full max-w-[560px]">
        <div className="mb-8 flex items-center gap-3">
          <LogoMark className="size-9" />
          <div>
            <p className="text-[13px] leading-none font-semibold tracking-[0.18em] text-ink">
              SEIKAI
            </p>
            <p className="mt-1.5 text-[11px] leading-none text-ink-faint">
              Achievement companion
            </p>
          </div>
        </div>

        <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-ink">
          Connect your Steam account
        </h1>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-ink-dim">
          Seikai reads your public Steam data directly from Valve. Nothing is uploaded anywhere, and
          your API key is stored in Windows Credential Manager — never in a file, a log, or this
          window after you close it.
        </p>

        <form onSubmit={handleSubmit} className="mt-7 space-y-5">
          <label className="block">
            <span className="flex items-center gap-1.5 text-xs font-medium text-ink">
              <UserRound className="size-3.5 text-ink-faint" aria-hidden="true" />
              Steam profile
            </span>
            <input
              value={profile}
              onChange={(event) => setProfile(event.target.value)}
              placeholder="https://steamcommunity.com/id/yourname"
              autoComplete="off"
              spellCheck={false}
              className="mt-2 w-full rounded-lg border border-line bg-surface-1 px-3 py-2.5 font-mono text-[12px] text-ink placeholder:text-ink-faint/70 focus:border-accent/60 focus:outline-none"
            />
            <span className="mt-1.5 block text-[11px] leading-relaxed text-ink-faint">
              A profile URL, a custom name, or a 17-digit SteamID64.
            </span>
          </label>

          <label className="block">
            <span className="flex items-center gap-1.5 text-xs font-medium text-ink">
              <KeyRound className="size-3.5 text-ink-faint" aria-hidden="true" />
              Steam Web API key
            </span>
            <input
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder="32 characters"
              type="password"
              autoComplete="off"
              spellCheck={false}
              className="mt-2 w-full rounded-lg border border-line bg-surface-1 px-3 py-2.5 font-mono text-[12px] text-ink placeholder:text-ink-faint/70 focus:border-accent/60 focus:outline-none"
            />
            <span className="mt-1.5 block text-[11px] leading-relaxed text-ink-faint">
              Get one free at{" "}
              <span className="font-mono text-[11px] text-ink-dim">{API_KEY_URL}</span> (any domain
              name works, e.g. <span className="font-mono text-[11px]">localhost</span>).
            </span>
          </label>

          <div className="rounded-lg border border-line bg-surface-1/60 px-3.5 py-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-3.5 text-verified" aria-hidden="true" />
              <p className="text-[11px] font-medium text-ink">One Steam setting must be public</p>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-ink-dim">
              Steam → Profile → Edit Profile → Privacy Settings → <strong>Game details: Public</strong>.
              Without it Valve returns no library or achievement data, and Seikai will say so rather
              than showing you an empty account.
            </p>
          </div>

          {error ? <ErrorPanel message={error} /> : null}

          {warning ? (
            <div className="rounded-[var(--radius-card)] border border-manual/30 bg-manual/10 px-4 py-3.5">
              <p className="text-sm text-manual">{warning}</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-dim">
                Your account is linked, so you can continue and fix this later.
              </p>
              <button
                type="button"
                onClick={() => navigate("/library", { replace: true })}
                className="mt-2.5 rounded-md border border-line-strong px-2.5 py-1 text-xs text-ink transition-colors hover:bg-surface-2"
              >
                Continue anyway
              </button>
            </div>
          ) : null}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-bright disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowRight className="size-4" aria-hidden="true" />
              )}
              {busy ? "Working…" : "Connect account"}
            </button>
            {status ? (
              <span className="text-xs text-ink-dim" role="status">
                {status}
              </span>
            ) : null}
          </div>
        </form>

        <div className="mt-8 flex items-center gap-2 border-t border-line pt-5">
          <Badge tone="neutral">Local only</Badge>
          <Badge tone="neutral">No password</Badge>
          <Badge tone="neutral">Steam Web API</Badge>
        </div>
      </div>
    </div>
  );
}
