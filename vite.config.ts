import { cloudflare } from "@cloudflare/vite-plugin";
import { preact } from "@preact/preset-vite";
import { defineConfig } from "vite";
import { DEV_PORT } from "./ports.ts";

export default defineConfig({
  plugins: [preact(), cloudflare({ viteEnvironment: { name: "worker" } })],
  environments: { worker: { build: { sourcemap: true } } },
  server: { port: DEV_PORT, strictPort: true },
});
