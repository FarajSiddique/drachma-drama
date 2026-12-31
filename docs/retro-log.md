# Retro log

Mistakes made while building this, and what stops each one now. The `retro` skill keeps it up to date.

## Stopped by a check

| Mistake                                                                                                             | Seen in                             | Stopped by                                                                  |
| ------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | --------------------------------------------------------------------------- |
| A server loop waited less than 1 ms, so it spun and sent 5,600 updates a second instead of 30                       | First timing test, PR #1            | `whole-millisecond-timers`                                                  |
| Player 0 was assumed to be the player on this screen                                                                | The prototypes' minigames           | `no-fixed-seat`                                                             |
| A seat was used as a yes or no, which treats seat 0 as nobody                                                       | The prototypes' board and minigames | Oxlint `typescript/strict-boolean-expressions`                              |
| Browser tests could run against another branch, because every checkout shared port 5190 and reused any server on it | Steps 2 and 3, PRs #4 and #5        | Each worktree has its own port (`ports.ts`), and tests never reuse a server |
| The close camera hid the hero, first behind the hound, then behind a shrine                                         | The 3D board, PR #5                 | `tests/client/in-sight.test.ts`                                             |
| The first room after a first deploy failed twice, and nothing retried                                               | Timing test, PR #1                  | A test that room creation survives failures                                 |

## Needs a fix

| Mistake                                                    | Seen in            | Plan                                                                          |
| ---------------------------------------------------------- | ------------------ | ----------------------------------------------------------------------------- |
| Cloudflare logs every WebSocket message unless told not to | Timing test, PR #1 | Set `observability.logs.invocationLogs: false` in the PR that adds a minigame |

## Seen once

Not worth a rule until it happens again.

| Mistake                                                    | Seen in             |
| ---------------------------------------------------------- | ------------------- |
| A second list was written by hand to match an existing one | Setting up linting  |
| A bulk rename changed a word in a message players see      | The 3D board, PR #5 |
