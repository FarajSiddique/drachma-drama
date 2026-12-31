# Retro log

Mistakes made while building this, and what stops each one now. The `retro` skill keeps it up to date.

## Stopped by a check

| Mistake                                                                                                       | Seen in                                           | Stopped by                                                                            |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------- |
| A server loop waited less than 1 ms, so it spun and sent 5,600 updates a second instead of 30                 | First timing test, PR #1                          | `whole-millisecond-timers`                                                            |
| Player 0 was assumed to be the player on this screen                                                          | The prototypes' minigames                         | `no-fixed-seat`                                                                       |
| A seat was used as a yes or no, which treats seat 0 as nobody                                                 | The prototypes' board and minigames               | Oxlint `typescript/strict-boolean-expressions`                                        |
| Cloudflare logged every WebSocket message                                                                     | Timing test, PR #1                                | `invocationLogs: false` in `cloudflare.config.ts`, which is a setting and not a check |
| The first room after a first deploy failed twice, and nothing retried                                         | Timing test, PR #1                                | A test that room creation survives failures                                           |
| A seat had an advantage: seat 0 struck first, bots took turns by seat, heroes were pushed apart in seat order | The hound prototype, and step 5 while building it | A test that swaps everyone's seat and expects the same round                          |

## Seen once

Not worth a rule until it happens again.

| Mistake                                                                                                 | Seen in             |
| ------------------------------------------------------------------------------------------------------- | ------------------- |
| A second list was written by hand to match an existing one                                              | Setting up linting  |
| Inputs that arrived late queued up, so that player stayed a tick behind. Only real Cloudflare showed it | Step 5, room rounds |
| The room read the clock twice for one message, so a returning player got slightly under 45 seconds      | Step 5, room rounds |
