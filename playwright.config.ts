import { defineConfig } from "@playwright/test";
import { TEST_PORT } from "./ports.ts";

const url = `http://localhost:${TEST_PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  // Without a graphics card each picture is slow to draw. On GitHub's small computer, two tests at once starve each other.
  ...(process.env["CI"] && { workers: 1 }),
  expect: { timeout: 15_000 },
  // without a limit, a click on a button that never shows waits until the whole test runs out of time
  use: { baseURL: url, viewport: { width: 1440, height: 810 }, actionTimeout: 15_000 },
  // a server that is already there could be running other code
  webServer: { command: `npx vite --port ${TEST_PORT} --bypass-lock`, url, reuseExistingServer: false },
});
