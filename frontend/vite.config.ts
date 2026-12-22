import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const VIDEO_PROXY_TIMEOUT_MS = 12 * 60 * 1000;

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api/videos": {
        target: "http://localhost:3000",
        changeOrigin: true,
        timeout: VIDEO_PROXY_TIMEOUT_MS,
        proxyTimeout: VIDEO_PROXY_TIMEOUT_MS,
      },
      "/api": { target: "http://localhost:3000", changeOrigin: true },
    },
  },
});
