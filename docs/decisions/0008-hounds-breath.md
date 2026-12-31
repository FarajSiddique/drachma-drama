# 8. Hound's Breath

**Decided:** 31 December 2026

Four heroes on a platform, three heads breathing fire at them. The last one standing wins.

## The round

- Three hearts each. The round ends when one hero is left, or after 55 seconds. The hound speeds up until 45 seconds.
- **Fire and rocks** take a heart. A warning on the ground comes first, and they start hurting 0.1 seconds after they land, for everyone. That covers the lag of a room an ocean away (106 ms, see [decision 1](0001-durable-objects.md)). The server decides every hit and never rewinds time for one player, because the others would see hits that look wrong.
- **A shove** throws a hero almost three body widths and does no damage itself. The same hero cannot be shoved again for 1 second, so three players cannot pin one.
- **A shove does not protect.** In the prototype it made you immune to everything for half a second, so shoving someone into fire often saved them.
- **Only being knocked takes you over the edge.** Walking and dashing stop there. A fall costs a heart, even right after a burn, and you return near the middle.
- **After losing a heart** nothing can touch you for 1.5 seconds.
- **Once you are out**, you watch.
- **Starting spots are shuffled**, because the outer two are closer to the edge. The hound aims at random among whoever is still in.

## Ranking

Whoever lasted longest. If time runs out, more hearts wins. Anything still level is a coin flip. The prototype also gave a point per shove, which let ten shoves outrank surviving nine seconds longer.

## Starting, dropping and coming back

- Everyone sees the goal, the controls and a Ready button. The round starts when every connected player is ready, or after 20 seconds, with a 3-2-1 countdown. Bots are always ready.
- **A bot takes over after 1 second** without a message from a browser, not the usual 10, because 10 seconds is a third of a round. This also covers a hidden tab, so a client sends its input on every tick, even when nothing is pressed. The player gets the hero back, with the hearts it has left, as soon as the browser is heard from.
- **Until then** the hero keeps going the way it was going, without repeating a dash or a strike.
- **When only bots are left**, the server works out the rest at once and shows the results.
- **If the room restarts**, the round starts again from the Ready screen. If every player drops, bots finish it, and then the match pauses. If both happen, the round waits for the first player back.

## Bots

One skill level, for empty seats and dropped players alike. A bot does not notice 16% of attacks. Those still hurt, both the bot and a player in that seat. Bots treat players and bots the same.

They think at random moments, about eight times a second. When they took turns in seat order, the last seat won 23% of rounds instead of 25%.

## The room

`src/server/round.ts` runs one round, from the Ready screen to the last place, and sends about 30 snapshots a second.

- **It lives in memory only.** A storage write holds back every message until it lands. The room writes once when a round starts, with a time to start it again. If a restart loses the round, the first message, the first player back or that time starts a new one.
- **One input is used per tick.** When some arrive late, the hero has already walked those ticks, so they count as one, and no dash or strike in them is lost. Letting them wait in line cost up to a tick of extra lag on Cloudflare. When two arrive in the same tick with no gap before them, the second waits for the next tick, so uneven delivery does not make the hero stutter on its own player's screen.
- **Every snapshot is the whole state** plus what happened since the last one. Rounded to three decimals it is about 1.2 KB.
- **A client should stop sending while its tab is hidden.** Browsers slow a hidden tab down to about one message a second, which is just enough to keep the bot from taking over.

## The code

It is in `src/shared/minigames/hound/`, and every number that changes how it feels is in `tuning.ts`.

- **All four heroes finish each stage of a tick before the next stage begins.** Two who strike together shove each other. In the prototype, seat 0 always struck first.
- **Time is counted in whole ticks**, so the server and a client agree exactly.
- **`predict` moves one hero alone**, with the same code as the real round. A client uses it for its own hero, and leaves hits and new attacks to the server.
- **`step` returns events**: who shoved whom, who burned, who fell and who went out. Every screen shows the same sparks for the right heroes.
- **`results` gives each place** its hearts, how long it lasted and whether a coin flip decided it.
- **Every snapshot carries, per seat, the number of the last input the room used**, so a client can replay the ones after it. It also carries how many ticks the room has played since then on a guess. Those inputs will count as one, and a client that did not know would push its own hero ahead and back again on every late message.
- **A bot only reads the state**, so a seat can switch between a player and a bot on any tick.

`npm run sim:hound` plays rounds between four bots. They are only a rough guide to how four people will play:

| 20,000 bot rounds           |                    |
| --------------------------- | ------------------ |
| Length                      | 34 seconds         |
| First hero out after        | 21 seconds         |
| Rounds that run out of time | under 1%           |
| Shoves per round            | 27                 |
| Falls per round             | 0.5                |
| Wins by seat, first to last | 25%, 25%, 25%, 25% |
