import { fileURLToPath, URL } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const gateway = env.MUSICBOX_GATEWAY_URL ?? "http://localhost:8080";
  const proxy = { target: gateway, changeOrigin: false };

  return {
    plugins: [react()],
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    server: {
      host: true,
      port: 5173,
      strictPort: true,
      proxy: { "/api": proxy, "/media": proxy },
    },
    preview: {
      port: 4173,
      strictPort: true,
      proxy: { "/api": proxy, "/media": proxy },
    },
    build: {
      outDir: "dist",
      sourcemap: true,
    },
  };
});
