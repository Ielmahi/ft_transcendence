/* Backs the /health endpoint and the Compose healthcheck. Dependencies are
   reported separately so a failure names the component at fault. */

import { db } from "./db.ts";

export interface Health {
  status: "ok" | "degraded";
  db: "up" | "down";
  vault: "up" | "down" | "skipped";
}

async function checkDb(): Promise<"up" | "down"> {
  try {
    await db.$queryRaw`select 1`;
    return "up";
  } catch {
    return "down";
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
  const [dbState, vault] = await Promise.all([checkDb(), checkVault()]);
  return {
    status: dbState === "up" && vault !== "down" ? "ok" : "degraded",
    db: dbState,
    vault,
  };
}
