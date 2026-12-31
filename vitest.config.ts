import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      { test: { name: "shared", include: ["tests/shared/**/*.test.ts"] } },
      {
        plugins: [cloudflareTest({ config: true })],
        test: { name: "server", include: ["tests/server/**/*.test.ts"] },
      },
    ],
  },
});
