# Drachma Drama

A browser board game for four friends. Claim shrines, charge tolls, fight over minigames and bankrupt each other across the River Styx, Mount Olympus or the Wine-Dark Sea.

![The lobby, with four heroes and three boards to pick from](docs/lobby.webp)

![Watching a rival pick a boon on the 3D board](docs/match.webp)

**So far:** four people can play a whole match from their own screens, with bots in empty seats. The 3D board plays out every roll, toll, duel and theft, and the first minigame, Hound's Breath, is playable.

## Run it

Needs Node 22.19 or later.

```sh
npm install
npm run dev      # http://localhost:5190
```

A git worktree gets a port of its own instead, so several branches can run at once. `npm run dev` prints it.

| Command             | What it does                                                                   |
| ------------------- | ------------------------------------------------------------------------------ |
| `npm run check`     | Formatting, lint and types. Also runs before every commit                      |
| `npm run fix`       | Repair formatting and simple lint errors                                       |
| `npm test`          | Rules tests, and room tests inside the Workers runtime                         |
| `npm run sim`       | 20,000 matches between bots, to check the numbers in `economy.ts`              |
| `npm run sim:hound` | 1,000 minigame rounds between bots, to check `hound/tuning.ts`                 |
| `npm run e2e`       | Four real browsers in one room (first time: `npx playwright install chromium`) |
| `npm run deploy`    | Build and deploy to Cloudflare (first time: `npx cf auth login`)               |

`npm run test:slow` runs the room tests as if this computer were slow. A push that changes them does so first.

To see the 3D board without playing, open `/dev/board` on the dev server. It has sample matches, both views and every animation, and is not part of the build.

To practice the minigame against bots, open `/dev/hound`. Add `?lag=80&jitter=30` for a worse connection, or `?freeze=345` for one that stops for that many milliseconds every 5 seconds.

To try the API by hand, open `bruno/` in Bruno. Or start the dev server and run `npx @usebruno/cli run rooms --env local` from that folder. In a worktree, add `--env-var base=<the address npm run dev prints>`.

## Where things live

- `src/shared/`: the rules, as plain TypeScript. Runs on the server, in the browser and in tests.
  - `protocol.ts`: every message between client and server
  - `names.ts`: every hero, board, god, minigame, boon, fate and money name. Rename things here.
  - `board/`: a whole match. `rules.ts` plays an action, `events.ts` lists what can happen, `bot.ts` picks an action. `economy.ts` has every balance number, and `pace.ts` how long everything takes to show.
  - `boards/`: the board ids
  - `minigames/`: what each minigame has to provide
- `src/server/`: `worker.ts` routes requests, `room.ts` is one game room, `saved.ts` is what it stores and what it waits for.
- `src/client/`: `net/` is the connection, `match/` plays events and words the cards, `ui/` is what you see.
  - `scene/`: the renderer, models, heroes and hound, with no idea of the board, so minigames can use them
  - `board/`: the 3D board. `view.tsx` is the component, `cast.ts` is what animations move, and `acts/` has the animation of each event.
  - `hound/`: the minigame's arena. `session.ts` hides the network, `arena.ts` draws, `controls.ts` reads the keys.
- `blender/`: the scripts that sculpt every model. `sh blender/build.sh` rebuilds them (needs Blender 5.3).
- `docs/decisions/`: why it is built this way.
- `docs/linting.md`: how code is checked, and how to add a rule. `docs/retro-log.md` has the mistakes behind them.

## License

None yet. You are welcome to read the code, but all rights are reserved.
