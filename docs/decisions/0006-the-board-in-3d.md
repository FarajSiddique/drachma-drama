# 6. The board in 3D

**Decided:** 31 December 2026

River Styx is drawn with three.js in the look approved in the prototypes: ink shadows, thick outlines and two-color rim light. The board draws whatever match it is given. The renderer and the heroes (`src/client/scene/`) know nothing about the board, so minigames can use them. The linter enforces that.

## What players see

- **Two views:** close on the action, and the whole board. Each player switches with a button. There is no turning or zooming, because the scenery is only built to be seen from the front.
- **The whole-board view looks down from higher than the prototype did.** There, the hound hid three spaces. The cost is most of the palace skyline, which the close view still shows.
- **The whole board always fits** in the part of the window that cards and buttons leave free, whatever the window's shape. It moves aside while a card is open and uses the space again afterwards. Always keeping room for a card made the board too small in a 1024 x 640 window, the smallest it is designed for.
- **Owned spaces** have the owner's color on the ring and roof, plus a badge with their emblem on the front rim. Color alone fails colorblind players, and Bront's amber was lost against the gold rim.
- **Minigame spaces** show an ivory laurel wreath. It suits every minigame, and no other space uses that color.
- **Heroes** get a floating portrait in the whole-board view, visible through buildings. Yours says "You". The close view only has the ring under whoever's turn it is.
- **The close camera moves aside when something is in the way.** At the back of the board the prototype's camera was inside the hound, so it now comes in front and sees wider. On the right, the shrine of one space stood in front of the next two, so it looks at those from the middle of the board.
- **Players who are out** stand beside the hound, see-through and river green.
- **The board is never still:** lava, flames, the hound and the heroes keep moving. The camera's slow drift stops for anyone who asked their computer to reduce motion.
- **Hovering** highlights a space and reports which one it is. What to say about it belongs to the interface.

## Slow computers

The game lowers quality by itself, with no settings menu: first resolution, then shadows, then glow. Outlines and colors never change, because they are the look. If none of it helps, the browser itself is holding frames back (some do to save battery), so full quality returns.

On an M5 Pro at 1440 x 810, a mid-game frame of the whole board takes about 3.0 ms, against 3.2 ms for the prototype measured the same way. No slow laptop has been tried yet.

## Loading

Models start loading in the lobby. If the match starts first, players see the board's still picture and a progress bar. A failed download is tried again, then offers a reload. Nobody waits for another player's download. A browser that cannot draw 3D gets a message, and the rest of the game still works.

## Models in the repo

We commit the finished models this board uses and the Blender scripts that make them. The raw exports stay out: they are about five times bigger, and the scripts can make them again. Models for the other boards arrive with those boards.
