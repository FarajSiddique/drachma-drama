import { cloudflare } from "@cloudflare/vite-plugin";
import { preact } from "@preact/preset-vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [preact(), cloudflare({ viteEnvironment: { name: "worker" } })],
  environments: { worker: { build: { sourcemap: true } } },
  server: { port: 5190, strictPort: true },
});
