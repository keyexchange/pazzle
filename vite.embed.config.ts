import { defineConfig } from "vite";

// The palace and replay alone, as one module another site can import. Run after the normal build.
export default defineConfig({
  publicDir: false,
  build: {
    target: "es2023",
    outDir: "dist/embed",
    lib: { entry: "src/embed/mount.ts", formats: ["es"], fileName: () => "pazzle.js" },
  },
});
