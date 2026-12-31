# 1. One Durable Object per room

**Decided:** 31 December 2026

Each room is a Cloudflare Durable Object. It holds the four WebSockets, runs the rules and saves the match. The same Worker serves the site.

**Why not Colyseus:** it is a good framework, but it needs a Node server that is always running, and four players in one room use very little of what it offers.

**What this costs us**

- We write our own sync and reconnect code.
- A deploy or a Cloudflare update can drop every socket and all memory at any time. So the room saves after every change, and clients reconnect to the same seat by token. A minigame that gets cut off is played again.
- A room stays near whoever created it. Friends far away will have more lag.

**Still to prove:** how steady a 30 updates per second loop is on the real network. Nothing is built on top of it until that test is done. If it fails, only `src/server/` and `src/client/net/` should need to change.
