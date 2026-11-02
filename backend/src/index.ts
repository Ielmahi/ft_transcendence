/* Entry point. Starts the server and closes it cleanly on a signal. */

import { assertEnv } from "./lib/env.ts";

assertEnv();

const { buildApp } = await import("./app.ts");
const { disconnect } = await import("./lib/db.ts");

const PORT = Number(process.env.PORT ?? 3000);

const app = await buildApp();

try {
  await app.listen({ port: PORT, host: "0.0.0.0" });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, async () => {
    app.log.info(`${signal} received, closing`);
    await app.close();
    await disconnect();
    process.exit(0);
  });
}
