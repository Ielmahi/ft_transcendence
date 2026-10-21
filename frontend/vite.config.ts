import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        /* The libraries in files of their own: they change far less often
           than our code, so browsers keep them cached between deployments,
           and no single file grows past the 500 kB warning. */
        manualChunks: {
          react: ["react", "react-dom", "react-dom/client"],
          router: ["react-router"],
          i18n: ["i18next", "react-i18next"],
          motion: ["motion"],
        },
      },
    },
  },
  server: {
    // Development talks to the backend directly; nginx does this in production.
    proxy: {
      "/api": "http://localhost:3000",
      "/ws":  { target: "ws://localhost:3000", ws: true },
      // Uploaded photos are files on the Docker volume, served by nginx.
      "/uploads": { target: "https://localhost", secure: false },
    },
  },
});
