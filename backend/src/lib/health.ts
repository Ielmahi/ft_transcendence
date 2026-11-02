/* Backs the /health endpoint and the Compose healthcheck. Dependencies are
   reported separately so a failure names the component at fault. */

import { readFile } from "node:fs/promises";
import { db } from "./db.ts";

// A daily backup is "stale" once it misses a run by a couple of hours.
const BACKUP_STALE_MS = 26 * 60 * 60 * 1000;
const BACKUP_MARKER = `${process.env.BACKUP_DIR ?? "/backups"}/last_success`;

export interface Health {
  status: "ok" | "degraded";
  db: "up" | "down";
  dbLatencyMs: number | null;
  vault: "up" | "down" | "skipped";
  backup: { state: "ok" | "stale" | "none"; last: string | null };
  uptimeSeconds: number;
  checkedAt: string;
}

async function checkDb(): Promise<{ state: "up" | "down"; latencyMs: number | null }> {
  const started = performance.now();
  try {
    await db.$queryRaw`select 1`;
    return { state: "up", latencyMs: Math.round(performance.now() - started) };
  } catch {
    return { state: "down", latencyMs: null };
  }
}

// Written by infra/backup/backup.sh after each successful run.
async function checkBackup(): Promise<Health["backup"]> {
  try {
    const last = (await readFile(BACKUP_MARKER, "utf8")).trim();
    const age = Date.now() - new Date(last).getTime();
    return { state: age < BACKUP_STALE_MS ? "ok" : "stale", last };
  } catch {
    return { state: "none", last: null };
  }
}

async function checkVault(): Promise<"up" | "down" | "skipped"> {
  const addr = process.env.VAULT_ADDR;
  if (!addr) return "skipped";
  try {
    const res = await fetch(`${addr}/v1/sys/health`, { signal: AbortSignal.timeout(2000) });
    // 200 unsealed, 429 standby, 503 sealed.
    return res.status === 200 || res.status === 429 ? "up" : "down";
  } catch {
    return "down";
  }
}

export async function checkHealth(): Promise<Health> {
  const [dbCheck, vault, backup] = await Promise.all([checkDb(), checkVault(), checkBackup()]);
  // Backups are reported but don't fail the check: the API still works.
  return {
    status: dbCheck.state === "up" && vault !== "down" ? "ok" : "degraded",
    db: dbCheck.state,
    dbLatencyMs: dbCheck.latencyMs,
    vault,
    backup,
    uptimeSeconds: Math.round(process.uptime()),
    checkedAt: new Date().toISOString(),
  };
}
