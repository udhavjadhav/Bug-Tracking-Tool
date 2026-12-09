import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // Consume shared packages from source so Rollup sees named ESM exports
      // (their published dist is CommonJS, which Rollup cannot statically analyze).
      "@frugal/shared-types": path.resolve(__dirname, "../../packages/shared-types/src/index.ts"),
      "@frugal/shared-validation": path.resolve(
        __dirname,
        "../../packages/shared-validation/src/index.ts",
      ),
    },
  },
  server: { port: 5173, host: true },
});
