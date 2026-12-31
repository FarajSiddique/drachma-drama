# Retro log

Mistakes made while building this, and what stops each one now. The `retro` skill keeps it up to date.

## Stopped by a check

| Mistake                                                                                       | Seen in                             | Stopped by                                     |
| --------------------------------------------------------------------------------------------- | ----------------------------------- | ---------------------------------------------- |
| A server loop waited less than 1 ms, so it spun and sent 5,600 updates a second instead of 30 | First timing test, PR #1            | `whole-millisecond-timers`                     |
| Player 0 was assumed to be the player on this screen                                          | The prototypes' minigames           | `no-fixed-seat`                                |
| A seat was used as a yes or no, which treats seat 0 as nobody                                 | The prototypes' board and minigames | Oxlint `typescript/strict-boolean-expressions` |

## Needs a fix

| Mistake                                                               | Seen in            | Plan                                                                          |
| --------------------------------------------------------------------- | ------------------ | ----------------------------------------------------------------------------- |
| Cloudflare logs every WebSocket message unless told not to            | Timing test, PR #1 | Set `observability.logs.invocationLogs: false` in the PR that adds a minigame |
| The first room after a first deploy failed twice, and nothing retries | Timing test, PR #1 | Retry room creation in the online match PR                                    |

## Seen once

Not worth a rule until it happens again.

| Mistake                                                    | Seen in            |
| ---------------------------------------------------------- | ------------------ |
| A second list was written by hand to match an existing one | Setting up linting |
