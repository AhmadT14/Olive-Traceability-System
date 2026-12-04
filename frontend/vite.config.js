import process from "node:process";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // A constant at build time, so a build for the real backend leaves the mock
  // data out.
  define: {
    __USE_MOCKS__: JSON.stringify(
      (loadEnv(mode, process.cwd()).VITE_USE_MOCKS || "")
        .trim()
        .toLowerCase() === "true",
    ),
  },
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
}));
