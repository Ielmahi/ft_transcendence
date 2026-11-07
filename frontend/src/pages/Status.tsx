import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Container } from "../components/ui/Container";
import { usePageTitle } from "../lib/hooks/usePageTitle";

/* Public status page. Polls the backend's /health (outside /api/v1, so it
   answers even when the app is broken) and keeps the last checks in memory
   for a small history bar. A 503 still carries the JSON body. */

type Health = {
  status: "ok" | "degraded";
  db: "up" | "down";
  dbLatencyMs: number | null;
  vault: "up" | "down" | "skipped";
  backup: { state: "ok" | "stale" | "none"; last: string | null };
  uptimeSeconds: number;
  checkedAt: string;
};

type Level = "ok" | "warn" | "down";

const POLL_MS = 30_000;
const HISTORY_SIZE = 30;

const dot: Record<Level, string> = {
  ok: "bg-ok",
  warn: "bg-clay-500",
  down: "bg-danger",
};

async function fetchHealth(): Promise<Health | null> {
  try {
    const res = await fetch("/health", { cache: "no-store" });
    return (await res.json()) as Health;
  } catch {
    return null; // backend unreachable
  }
}

function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function Status() {
  const { t, i18n } = useTranslation();
  const [health, setHealth] = useState<Health | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [history, setHistory] = useState<Level[]>([]);
  usePageTitle(t("statusPage.title"));

  useEffect(() => {
    let cancelled = false;
    async function poll() {
      const h = await fetchHealth();
      if (cancelled) return;
      setHealth(h);
      setLoaded(true);
      const level: Level = !h ? "down" : h.status === "ok" ? "ok" : "warn";
      setHistory((prev) => [...prev, level].slice(-HISTORY_SIZE));
    }
    poll();
    const id = setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const api: Level = !loaded ? "warn" : health ? "ok" : "down";
  const rows: { name: string; level: Level; detail: string }[] = [
    { name: t("statusPage.api"), level: api, detail: health ? t("statusPage.uptime", { value: formatUptime(health.uptimeSeconds) }) : "" },
    {
      name: t("statusPage.db"),
      level: !health ? "down" : health.db === "up" ? "ok" : "down",
      detail: health?.dbLatencyMs != null ? `${health.dbLatencyMs} ms` : "",
    },
    {
      name: t("statusPage.vault"),
      level: !health ? "down" : health.vault === "down" ? "down" : "ok",
      detail: health?.vault === "skipped" ? t("statusPage.skipped") : "",
    },
    {
      name: t("statusPage.backup"),
      level: !health ? "down" : health.backup.state === "ok" ? "ok" : "warn",
      detail: health?.backup.last
        ? new Date(health.backup.last).toLocaleString(i18n.language)
        : t("statusPage.never"),
    },
  ];

  const overall: Level = rows.some((r) => r.level === "down") ? "down" : rows.some((r) => r.level === "warn") ? "warn" : "ok";

  return (
    <Container className="py-12">
      <div className="max-w-2xl space-y-6">
        <header className="space-y-1">
          <h1 className="font-display text-3xl">{t("statusPage.title")}</h1>
          <p className="flex items-center gap-2 text-muted">
            <span className={`h-2.5 w-2.5 rounded-full ${dot[overall]}`} />
            {loaded ? t(`statusPage.overall.${overall}`) : t("statusPage.checking")}
          </p>
        </header>

        <ul className="divide-y divide-line rounded-lg border border-line">
          {rows.map((row) => (
            <li key={row.name} className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="flex items-center gap-3">
                <span className={`h-2.5 w-2.5 rounded-full ${dot[row.level]}`} />
                {row.name}
              </span>
              <span className="text-sm text-muted">{row.detail}</span>
            </li>
          ))}
        </ul>

        <section className="space-y-2">
          <h2 className="text-sm text-muted">{t("statusPage.history")}</h2>
          <div dir="ltr" className="flex gap-1">
            {history.map((level, i) => (
              <span key={i} className={`h-6 flex-1 rounded-sm ${dot[level]}`} />
            ))}
          </div>
          {health && (
            <p className="text-xs text-muted">
              {t("statusPage.lastCheck", { time: new Date(health.checkedAt).toLocaleTimeString(i18n.language) })}
            </p>
          )}
        </section>
      </div>
    </Container>
  );
}
