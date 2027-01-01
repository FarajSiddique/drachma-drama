# 3. How a match works

**Decided:** 31 December 2026

- Four seats, one board per match, picked by the host. Bots fill empty seats.
- A match lasts 10 rounds. It ends early if only one player is left. Otherwise the richest player wins, counting money plus property. A tie is settled at random.
- The money is drachmas. You earn it from tolls and from minigames.
- The starting player is random, and the start moves along one seat each round. With a fixed order, the first player won 33% of simulated matches and the last 18%.

## On a turn

- Before rolling, you may offer one rival a trade ([decision 4](0004-trading.md)).
- Roll two dice and move. Reaching the gate pays, whether you stop there or walk past. Doubles do nothing special.
- **Unclaimed shrine:** claim it or leave it. There is no auction.
- **Your own shrine:** raise it to a temple. You can only do this by landing there again.
- **A rival's shrine:** pay the toll, duel for it, or use a ward if you hold one.
- **Boon:** pick one of three. Everyone sees what you hold, and you hold one of each at most.
- **Fates:** a random card. Being carried on plays the space you land on. Swapping places does nothing else: no gate, no toll, no claim.
- **Thieves' crossing:** pick a rival to rob.
- **Minigame:** starts for everyone ([decision 8](0008-hounds-breath.md)). None repeats until every one that is built has been played.

## Duels

Double or nothing: win and pay nothing, lose and pay double. One die each, and ties are rolled again. The owner cannot refuse. You may duel even if you could not pay double, so a player who is about to go out always gets a last chance.

## Debt and going out

- Only the player whose turn it is can owe a debt. The thief and the Fates take the cash a rival has and stop there, so nobody loses a shrine or goes out on someone else's turn.
- Money goes first, then shrines at their scoring value, with no change given. The debtor picks them all in one choice, and may not add one that is not needed. If everything has to go, it goes without asking.
- You are out if you still owe after that. A last shrine that covers the debt keeps you in with nothing.
- The creditor keeps everything you had, temples included. Shrines that go to the bank are unclaimed again and lose their temples.

## Shades

A player who is out becomes a shade. Shades cannot win, own shrines or trade. They still play minigames, and a shade who wins one picks which rival gets the prize. A shade's second or third prize is lost, and nobody moves up.

## Actions and events

`play(match, seat, action, random)` in `rules.ts` returns the new match and a list of events, or null if the action is not allowed. `applyEvent` in `events.ts` is the only thing that changes a match, and clients use it too. A client keeps the old match and applies each event as its animation lands, so what it shows is right at every moment and ends up matching the server. A test replays 300 matches this way.

The last event is always `waiting`. It says which choice comes next. The match only waits when there is a real choice, so cards with nothing to decide have no "OK": the client decides how long to show them.

A minigame's result goes in through `finishMinigame`, not an action, so a player cannot send one.

## Bots

One skill level, and they treat people and bots the same. They rob whoever is winning and give a shade's prize to the poorest. The same bot covers a player who drops or runs out of time, except that it never trades for them ([decision 4](0004-trading.md)).

## Numbers

They all live in `src/shared/board/economy.ts`. `npm run sim` plays 20,000 matches between bots with random minigame results:

| Toll growth per round | Matches with an elimination | Someone out by round 5 |
| --------------------- | --------------------------- | ---------------------- |
| 20% (now)             | 52%                         | 9%                     |
| 30%                   | 63%                         | 14%                    |
| 40%                   | 71%                         | 18%                    |

Trading barely moves these: at 20% it was 50% without it. Kept at 20%, because real players may trade and duel more than bots do.

![What the simulation prints](../sim.webp)

## Board layout

24 spaces: 12 shrines, 4 Fates, 4 minigames, 2 boons, the gate and the thieves' crossing. The minigames replaced the prototype's two dueling grounds and two of its four boons.
