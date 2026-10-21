/// <reference types="vite/client" />

/* The variables the app reads from import.meta.env (frontend/.env*). Only
   names starting with VITE_ reach the browser: never put a secret here. */
interface ImportMetaEnv {
  readonly VITE_USE_FAKE_API?: "true" | "false";
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
