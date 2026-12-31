# 7. Animating the board

**Decided:** 31 December 2026

The rules settle a turn at once and each screen plays it back ([decision 5](0005-online-match.md)). This is what the board shows while that happens.

## Pace

Three of the four players are always watching, so pace matters as much as looks.

- About **6 seconds** of animation for a typical turn, and **8.5** with a duel. When a bot chooses from a card, the time to read it comes on top.
- Every length is in `src/shared/board/pace.ts`, because the room waits for the same times.
- **Nobody can skip.** If the player whose turn it is skipped, the other three would fall behind. A watcher who skipped would only wait longer.
- A tied duel shows both rolls, and each tie adds 0.8 seconds.

## Camera

The camera follows the hero whose turn it is and moves in close for a duel. When something involves heroes or shrines far apart, such as a theft, it pulls back so both ends are in view.

A player can switch to the whole board at any time. That is their own choice, so it stays on through everything, duels included, until they switch back.

## The big moments

- **Going out** is the biggest moment before the ending, at 4 seconds. The hero falls to their knees, green river fire takes them, and they rise as a shade: the same model, see-through and river green. Shades stand by the hound in the middle, in view but off the spaces.
- **Paying with shrines:** each one changes to its new owner's color, one at a time, with temples left standing. A shrine that goes to the bank crumbles back to an unclaimed altar.
- **Into a minigame:** the hound rears up and roars, then fire sweeps across the screen and opens on the arena. 2.5 seconds.
- **Out of a minigame:** fire again, then the whole board, with each prize landing on its hero from last place to first. 3 seconds.
- **The end:** a count of about 10 seconds. Each player's shrines light up and add to their total, from last place to first, because nobody has been adding up property. Then the camera moves in on the winner, and the results card opens. If only one player is left there is nothing to count, so it goes straight to the winner.

## Smaller ones

- **Fates:** once the card closes, the hero reacts. Changing places sends both heroes through the air at the same time.
- **Boons** light up on the hero when gained and when used. Between those moments nothing marks the hero, because the player panel already says what they hold.
- **A shade's gift** flies from the shade to the rival they picked.
- **The start:** the camera sweeps down from the whole board to whoever goes first.

## Reduced motion

For anyone who asked their computer to reduce motion, the screen does not shake or flash, and the camera cuts where it would sweep.
