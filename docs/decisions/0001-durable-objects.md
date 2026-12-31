# 1. One Durable Object per room

**Decided:** 31 December 2026

Each room is a Cloudflare Durable Object. It holds the four WebSockets, runs the rules and saves the match. The same Worker serves the site.

**Why not Colyseus:** it is a good framework, but it needs a Node server that is always running, and four players in one room use very little of what it offers.

**What this costs us**

- We write our own sync and reconnect code.
- A deploy or a Cloudflare update can drop every socket and all memory at any time. So the room saves after every change, and clients reconnect to the same seat by token. A minigame that gets cut off is played again from its Ready screen.
- A room stays near whoever created it. Friends far away will have more lag.

## Is it steady enough for minigames?

**Yes, for friends in the same part of the world.** Tested 31 December 2026 with [four dots at 30 updates per second](https://github.com/FarajSiddique/drachma-drama/tree/21ad55d74ded0a7038303e26a2f58c5b9c1bfb1a/experiments/timing), from one home connection in New York.

|                                   | Rooms nearby                            | Rooms in Europe                     |
| --------------------------------- | --------------------------------------- | ----------------------------------- |
| Room-minutes                      | 36                                      | 18                                  |
| Ping, typical                     | 14 to 23 ms                             | 92 ms                               |
| Key press to movement, typical    | 29 to 38 ms                             | 106 ms                              |
| Key press to movement, slowest 1% | 67 ms                                   | 134 ms                              |
| Whole room froze over 100 ms      | never                                   | twice, 103 ms each (3 of 4 players) |
| One player froze over 100 ms      | 18 times, about once per 8 minutes each | 5 times                             |
| Longest freeze                    | 345 ms                                  | 294 ms                              |
| Dropped connections               | 0                                       | 0                                   |

Two caveats:

- A 30 second trial just before this one had a 1.4 second freeze in its only Europe room. It did not happen again in the 18 minutes above, and the cause is unknown.
- All players were on one connection, on one afternoon. Friends on their own connections still need to try it.

A room is created near whoever makes it, so a friend overseas gets the Europe column.

## What the minigames must do because of this

- **Whole-millisecond waits in the server loop, never below 1 ms.** On Cloudflare, `Date.now()` inside a timer is the time the timer was due. A shorter wait does not move the clock, so the loop spins: the first version of the test sent 5,600 updates a second instead of 30. It does not happen locally.
- **The server cannot notice its own stalls**, for the same reason. Measure from the players' side.
- **Ride out a player's freeze of about 350 ms.** Predict their own hero, and hide the gap for everyone else.
- **Turn off invocation logs** before a minigame ships (`observability.logs.invocationLogs: false`). Otherwise every message a player sends is a log line, 120 a second per room.
