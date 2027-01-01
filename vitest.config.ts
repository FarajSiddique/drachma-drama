import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      // without `css`, every stylesheet a test reads is empty
      { test: { name: "shared", include: ["tests/shared/**/*.test.ts"], css: true } },
      { test: { name: "client", include: ["tests/client/**/*.test.ts"] } },
      { test: { name: "lint", include: ["lint/canary/canary.test.ts"] } },
      {
        plugins: [cloudflareTest({ config: true })],
        test: {
          name: "server",
          include: ["tests/server/**/*.test.ts"],
          env: { SLOW: process.env["SLOW"] ?? "" },
          ...(process.env["SLOW"] && { testTimeout: 30_000 }),
        },
      },
    ],
  },
});
