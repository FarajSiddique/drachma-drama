# Retro log

Mistakes made while building this, and what stops each one now. The `retro` skill keeps it up to date.

## Stopped by a check

| Mistake                                                                                                             | Seen in                                           | Stopped by                                                                                |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| A server loop waited less than 1 ms, so it spun and sent 5,600 updates a second instead of 30                       | First timing test, PR #1                          | `whole-millisecond-timers`                                                                |
| Player 0 was assumed to be the player on this screen                                                                | The prototypes' minigames                         | `no-fixed-seat`                                                                           |
| A seat was used as a yes or no, which treats seat 0 as nobody                                                       | The prototypes' board and minigames               | Oxlint `typescript/strict-boolean-expressions`                                            |
| Cloudflare logged every WebSocket message                                                                           | Timing test, PR #1                                | `invocationLogs: false` in `cloudflare.config.ts`, which is a setting and not a check     |
| The first room after a first deploy failed twice, and nothing retried                                               | Timing test, PR #1                                | A test that room creation survives failures                                               |
| A seat had an advantage: seat 0 struck first, bots took turns by seat, heroes were pushed apart in seat order       | The hound prototype, and step 5 while building it | A test that swaps everyone's seat and expects the same round                              |
| Browser tests could run against another branch, because every checkout shared port 5190 and reused any server on it | Steps 2 and 3, PRs #4 and #5                      | Each worktree has its own port (`ports.ts`), and tests never reuse a server               |
| The close camera hid the hero, first behind the hound, then behind a shrine                                         | The 3D board, PR #5                               | `tests/client/in-sight.test.ts`                                                           |
| Room tests assumed a fast computer: they timed a wait from when a message about it arrived                          | Steps 5 and 6, PRs #5 and #7                      | `npm run test:slow`, which runs before a push that changes them                           |
| A commit broke a unit test and nothing said so                                                                      | Step 6, PR #7, and trading, PR #10                | `npm run test:quick`, which runs before every commit                                      |
| A browser test assumed bots do nothing before the player's first turn, and then hung for minutes                    | Step 6, PR #7, and trading, PR #10                | Nothing stops it, but `actionTimeout` in `playwright.config.ts` fails it after 15 seconds |

## Seen once

Not worth a rule until it happens again.

| Mistake                                                                                                 | Seen in             |
| ------------------------------------------------------------------------------------------------------- | ------------------- |
| A second list was written by hand to match an existing one                                              | Setting up linting  |
| Inputs that arrived late queued up, so that player stayed a tick behind. Only real Cloudflare showed it | Step 5, room rounds |
| The room read the clock twice for one message, so a returning player got slightly under 45 seconds      | Step 5, room rounds |
| A bulk rename changed a word in a message players see                                                   | The 3D board, PR #5 |
| With reduced motion, numbers never went away, because the end of their CSS animation removed them       | Board, PR #8        |
| Dice and words went off the edge of the whole-board view                                                | Board, PR #8        |
| A browser test waited on a round that a slow computer had already ended. `test:slow` cannot catch it    | Step 6, PR #7       |
| A lint fix broke `npm run sim`, and no check runs it                                                    | Trading, PR #10     |
| One card's styles lost to the match screen's, which only looking at it showed                           | Trading, PR #10     |
