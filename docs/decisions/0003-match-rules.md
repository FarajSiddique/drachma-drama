# 3. How a match works

**Decided:** 31 December 2026

- Four seats, one board per match, picked by the host. Bots fill empty seats.
- A match lasts 10 rounds. It ends early if only one player is left. Otherwise the richest player wins, counting money plus property.
- The money is drachmas. You earn it from tolls and from minigames.
- Landing on a minigame space starts a minigame for everyone. None repeats within a match.
- If you cannot pay a debt, you hand over shrines of your choice until it is covered. With no money and no shrines left, you are out and become a shade.
- Shades cannot win, own shrines or trade. They still play minigames, and a shade who wins one picks which rival gets the prize.

## Numbers

They all live in `src/shared/board/economy.ts`. In a simulation of 20,000 matches with simple bots and random minigame results, about 72% had an elimination. The first usually came in round 7, and each match had about 7 minigames. Real players will differ, so expect to tune.

## Board layout

24 spaces: 12 shrines, 4 Fates, 4 minigames, 2 boons, the gate and the thieves' crossing. The minigames replaced the prototype's two dueling grounds and two of its four boons. Duels still happen when someone refuses a toll.
