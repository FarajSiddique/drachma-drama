# 9. Hound's Breath on screen

**Decided:** 31 December 2026

Everyone plays in the same arena from the same angle, each on their own screen. The rules are in decision 8. This is what players see and feel.

## Controls

- WASD or the arrow keys move, Space dashes, and E, J or a left click strikes. Dashes and strikes go the way the hero faces.
- **The mouse does not aim.** Aiming would add a direction to every input, the rules and the bots, and would favor a mouse over a trackpad.
- Leaving the window releases every key.

## Hiding the network

- **Your own moves, dashes and swings show at once.** Hearts, burns and shoves show only when the server confirms them, so a heart never disappears and comes back.
- **Warnings and fire run on the same clock as your own hero.** A dodge that looks clean normally is clean. In return, a new warning shows slightly late.
- **When the server puts your hero somewhere else,** it glides there over about 100 ms, and jumps only if it is far off.
- **Rivals are drawn about 100 ms in the past,** which hides normal jitter. If updates stop, they keep moving for up to 250 ms, then stand still, then glide to where they really are. Together that covers the worst freeze measured nearby, 345 ms. A longer delay would hide more but make rivals harder to hit.
- A swing at the edge of your reach can look like a hit and miss, because the server never rewinds.
- After 1 second without updates, a note says the game is reconnecting. That is also when a bot takes over.

**The code:** `src/client/hound/session.ts` turns what the room sends into something to draw. `own.ts` runs ahead of the room and `rivals.ts` stays behind it. `tests/client/hound-session.test.ts` plays them over a pretend network with uneven delays and that freeze.

## The same view for everyone

- **The camera is fixed and always fits the whole platform.** The prototype's drifted toward the survivors, and narrow windows lost up to 7% of the floor. Now they zoom out, and wide ones only gain scenery.
- **Nothing covers the floor.** Two player cards sit on each side of the timer, along the top. The ring under your hero refills as your dash recharges, in place of the bar.

## Which hero is yours

Yours keeps a "You" tag and a brighter, pulsing ring, both visible through fire and rocks. Rivals have their player name overhead, smaller and dimmer.

## Whose hits shake the screen

Strong shake and the red flash are for when you are burned, are shoved or land a shove. Everyone sees sparks and text for every hit, and a light shake when fire or a rock lands. Anyone who asked their computer to reduce motion gets no shake or flash.

## Start and finish

- The Ready screen sits over the arena, with the heroes already in their starting spots, so you can find yourself before the countdown.
- Once you are out, you keep the same view, and your card shows your place.
- After the last hit the arena holds for 1 second. The player cards stay as they were and nobody cheers yet, so nothing gives away the end. Results then show for 6 seconds and close by themselves, because a button would let one slow player hold up the other three.
- Each row shows place, hero, player, hearts left or time survived, and prize. A tie says it was settled by a coin flip.
- When the last person goes out, the room plays the rest at once. The picture stops at that moment instead of showing the bots jump to where they ended up.

## Without the arena

In a browser that cannot draw 3D, while the arena still loads, or after the graphics card stops, a bot plays for you and a note says so. The hearts, the Ready screen and the results still show.

![The Ready screen over the arena](../hound-ready.webp)
![Fire from the hound, and a shove](../hound-play.webp)
