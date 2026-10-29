import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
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
    proxy: {
      "/api": "http://localhost:3000",
      "/ws":  { target: "ws://localhost:3000", ws: true },
      "/uploads": { target: "https://localhost", secure: false },
    },
  },
});
