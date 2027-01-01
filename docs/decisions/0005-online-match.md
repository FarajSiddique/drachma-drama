# 5. How a match runs online

**Decided:** 31 December 2026

## The room sets the pace

The rules settle a turn instantly, but showing it takes seconds. `src/shared/board/pace.ts` says how long each event takes to show. The room adds that up before a bot acts, a player's clock starts or a minigame begins. Every screen plays events for the same time.

The room never waits for a browser to say it is done, because one frozen laptop would hold up everyone. A screen that falls behind plays at double speed. More than 8 seconds behind, or in a hidden tab, it goes straight to the present.

A bot rolls after half a second and thinks for 1.5 seconds on a card. Any pick lights up for a second before it happens, so watchers see what was chosen. A trade takes longer to read, so a bot takes 2 seconds to answer one, and the answer stays up for 2 more.

## What is sent

After each action the room sends the choice, its events and the whole match after them. The match is a few KB, so a screen can never stay wrong for long. Someone who joins or reloads gets the match as it is now, with no replay.

- Everything in a match is public. Only seat tokens stay on the server.
- While a player builds a trade, only the fact that they are building is sent. A draft is not part of the match.
- Times are sent as "milliseconds from now", because no two computers agree on the time.
- Every choice has a number, and an action names the one it answers. A double click or a late click does nothing.

A screen never shows a result before its event has played. Money, shrines, whose turn it is and your own card all follow the played events (`src/client/match/playback.ts`).

## Watching

You see the real card a rival is choosing from, smaller and read only, worded for you: "Ben owes you 120". Hover a space for its owner, price and tolls, or a player for what they hold. A feed keeps the last five things that happened.

People go by their own names, with their hero's portrait and color. A bot in an empty seat uses the hero's name.

## Who is playing

- The host can start at any time, even alone. Seats lock until the match is over.
- **Idle:** after 45 seconds a bot makes that one choice. An offer to trade is declined after 30 ([decision 4](0004-trading.md)).
- **Dropped:** a bot covers after 10 seconds, until they return. In a minigame it is 1 second. An offer waiting for them stays open for its full 30 seconds.
- **Left:** a bot covers at once. The same browser can still come back.
- **Everyone gone:** the match pauses, and resumes with a full 45 seconds. The room is deleted after 6 hours.
- The host can end the match, which sends everyone to the lobby with no winner. After the results the same button starts a rematch. A match does not end just because every person is a shade, since shades still matter. It does end when one player is left (decision 3).

## Surviving a restart

Everything the room is waiting for is saved as the time it is due. A room has one Cloudflare alarm, set for whichever comes first (`src/server/saved.ts`). Alarms are saved too, so a deploy in the middle of a match costs a reconnect and nothing else. The only in-memory timers are the ones that run a minigame, and losing them starts that minigame again ([decision 8](0008-hounds-breath.md)).

A laptop that loses its network without closing the connection can look connected for a while. The 45 seconds cover that.

## Creating a room

The first rooms after a first deploy can fail inside Cloudflare. Creating one is tried up to five times with a new code each time, because a failed try may still have made its room.

## Until the other steps land

- Heroes move from space to space without walking, until turns are animated.
