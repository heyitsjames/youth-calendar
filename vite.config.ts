import { defineConfig } from "vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  base: "/",
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
  ],
  server: {
    // The API lives in the Worker. Locally, forward /api to the live site by
    // default (saves are real!) or to `wrangler dev` with API_TARGET=http://localhost:8787.
    proxy: {
      "/api": {
        target: process.env.API_TARGET ?? "https://youth-calendar.afton2ndward.com",
        changeOrigin: true,
      },
    },
  },
});
