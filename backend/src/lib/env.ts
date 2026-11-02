/* Fails fast at boot when a required secret is missing, instead of running
   with an empty JWT key or no database. In Docker these come from Vault
   (scripts/with-vault.mjs); outside Docker, from the shell environment. */

const REQUIRED = ["DATABASE_URL", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"] as const;
const MIN_SECRET_LENGTH = 32;

export function assertEnv(): void {
  const missing = REQUIRED.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.error(`Missing required environment variables: ${missing.join(", ")}`);
    process.exit(1);
  }

  for (const key of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"] as const) {
    if (process.env[key]!.length < MIN_SECRET_LENGTH) {
      console.error(`${key} must be at least ${MIN_SECRET_LENGTH} characters`);
      process.exit(1);
    }
  }
}
