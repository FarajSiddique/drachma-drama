import { defineConfig } from "@playwright/test";

const url = "http://localhost:5190";

export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL: url, viewport: { width: 1440, height: 810 } },
  webServer: { command: "npx vite", url, reuseExistingServer: true },
});
