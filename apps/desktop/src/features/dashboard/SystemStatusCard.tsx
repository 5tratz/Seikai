import { useQuery } from "@tanstack/react-query";

import { Badge } from "../../components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import { cn } from "../../lib/cn";
import {
  describeError,
  getAppInfo,
  getDatabaseHealth,
  isTauriRuntime,
} from "../../services/system";

function formatBytes(bytes: number): string {
  if (bytes <= 0) {
    return "0 B";
  }
  const units = ["B", "KB", "MB", "GB"];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** exponent;
  return `${value.toFixed(exponent === 0 ? 0 : 1)} ${units[exponent]}`;
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-line py-2 last:border-0">
      <dt className="text-xs text-ink-faint">{label}</dt>
      <dd
        className={cn(
          "tabular max-w-[60%] truncate text-right text-xs text-ink",
          mono && "font-mono text-[11px]",
        )}
        title={value}
      >
        {value}
      </dd>
    </div>
  );
}

/**
 * Live proof that the webview, the IPC bridge and SQLite are wired together.
 * It reads real values from Rust — nothing here is simulated.
 */
export function SystemStatusCard() {
  const runtimeAvailable = isTauriRuntime();

  const info = useQuery({
    queryKey: ["system", "app-info"],
    queryFn: getAppInfo,
    enabled: runtimeAvailable,
    retry: false,
  });

  const health = useQuery({
    queryKey: ["system", "database-health"],
    queryFn: getDatabaseHealth,
    enabled: runtimeAvailable,
    retry: false,
  });

  const failure = info.error ?? health.error;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <CardTitle>Local runtime</CardTitle>
          {runtimeAvailable ? (
            <Badge tone="verified">Connected</Badge>
          ) : (
            <Badge tone="manual">Browser preview</Badge>
          )}
        </div>
        <CardDescription>
          Everything Seikai stores lives on this machine. This panel reports what the native
          layer is actually running.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {!runtimeAvailable && (
          <p className="rounded-lg border border-line bg-surface-2/60 px-3 py-2.5 text-xs leading-relaxed text-ink-dim">
            The Tauri runtime is not available in a plain browser tab. Start the desktop shell with{" "}
            <code className="font-mono text-[11px] text-ink">pnpm tauri dev</code> to see live values.
          </p>
        )}

        {runtimeAvailable && failure && (
          <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs leading-relaxed text-danger">
            {describeError(failure)}
          </p>
        )}

        {runtimeAvailable && !failure && (info.isPending || health.isPending) && (
          <p className="text-xs text-ink-faint">Reading local runtime…</p>
        )}

        {runtimeAvailable && info.data && health.data && (
          <dl className="mt-1">
            <Row label="Application" value={`${info.data.name} ${info.data.version}`} />
            <Row label="Build profile" value={info.data.profile} />
            <Row label="Tauri" value={info.data.tauriVersion} />
            <Row label="SQLite" value={health.data.sqliteVersion} />
            <Row label="Target" value={info.data.target} />
            <Row
              label="Schema version"
              value={`${health.data.schemaVersion} / ${health.data.latestSchemaVersion}`}
            />
            <Row label="Tables" value={String(health.data.tableCount)} />
            <Row label="Journal mode" value={health.data.journalMode} />
            <Row label="Foreign keys" value={health.data.foreignKeys ? "enforced" : "off"} />
            <Row label="Database size" value={formatBytes(health.data.sizeBytes)} />
            <Row label="Database path" value={health.data.path} mono />
          </dl>
        )}
      </CardContent>
    </Card>
  );
}
