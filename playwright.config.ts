import { defineConfig } from "@playwright/test";
import { TEST_PORT } from "./ports.ts";

const url = `http://localhost:${TEST_PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL: url, viewport: { width: 1440, height: 810 } },
  // a server that is already there could be running other code
  webServer: { command: `npx vite --port ${TEST_PORT} --bypass-lock`, url, reuseExistingServer: false },
});
