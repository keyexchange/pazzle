import { defineConfig } from "vite";

export default defineConfig({
  // Relative asset URLs so the built app can be served at / or under a subpath such as /pazzle/.
  base: "./",
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8787",
        changeOrigin: false,
      },
    },
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
  },
  build: {
    target: "es2023",
    outDir: "dist",
    sourcemap: false,
    assetsInlineLimit: 0,
  },
});
