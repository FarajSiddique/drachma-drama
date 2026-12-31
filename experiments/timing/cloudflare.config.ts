import { defineConfig, exports } from "cf/config";
import * as entrypoint from "./worker.ts" with { type: "cf-worker" };

/** Separate from the game's Worker, so this can be deleted without touching anyone's rooms. */
export default defineConfig({
  worker: {
    name: "drachma-drama-timing",
    compatibilityDate: "2026-12-17",
    entrypoint,
    assets: { notFoundHandling: "single-page-application", runWorkerFirst: ["/api/*"] },
    exports: { TimingRoom: exports.durableObject({ storage: "sqlite" }) },
    // Otherwise every message a player sends is logged, 120 a second per room.
    observability: { logs: { enabled: true, invocationLogs: false } },
  },
});
