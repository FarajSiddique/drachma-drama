# 2. The server decides, and the rules are shared code

**Decided:** 31 December 2026

`src/shared/` holds every rule as plain TypeScript and plain data. It cannot import three.js, Preact, Cloudflare or anything from `client/` or `server/`. The linter enforces that.

**Board turns:** a client sends an action. The server checks it, rolls any dice, updates the match and sends back a list of events. Each client plays those events as animation in its own time. The rules never wait for an animation.

**Minigames:** the server runs the simulation at 30 updates per second and sends snapshots. A client runs the same code to predict its own hero, and smooths the other three between snapshots.

**Bots** live in `shared/` and send the same input as a player, so the server treats both alike. A bot plays every empty seat, and covers for anyone who drops until they return. In a minigame that happens after 1 second ([decision 8](0008-hounds-breath.md)).
