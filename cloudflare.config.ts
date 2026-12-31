import { defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/server/worker.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "drachma-drama",
    compatibilityDate: "2026-12-17",
    entrypoint,
    assets: { notFoundHandling: "single-page-application", runWorkerFirst: ["/api/*"] },
    exports: { Room: exports.durableObject({ storage: "sqlite" }) },
    // Otherwise every message a player sends during a minigame is a log line, 120 a second per room.
    observability: { enabled: true, logs: { invocationLogs: false } },
  },
});
