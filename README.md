# Drachma Drama

A browser board game for four friends. Claim shrines, charge tolls, fight over minigames and bankrupt each other across the River Styx, Mount Olympus or the Wine-Dark Sea.

![The lobby, with four heroes and three boards to pick from](docs/lobby.webp)

**So far:** you can create a room, share the link, pick heroes and a board, and get your seat back after a disconnect. The rules of a match are written and tested. Playing one online comes next.

## Run it

Needs Node 22.19 or later.

```sh
npm install
npm run dev      # http://localhost:5190
```

A git worktree gets a port of its own instead, so several branches can run at once. `npm run dev` prints it.

| Command          | What it does                                                                   |
| ---------------- | ------------------------------------------------------------------------------ |
| `npm run check`  | Formatting, lint and types. Also runs before every commit                      |
| `npm run fix`    | Repair formatting and simple lint errors                                       |
| `npm test`       | Rules tests, and room tests inside the Workers runtime                         |
| `npm run sim`    | 20,000 matches between bots, to check the numbers in `economy.ts`              |
| `npm run e2e`    | Four real browsers in one room (first time: `npx playwright install chromium`) |
| `npm run deploy` | Build and deploy to Cloudflare (first time: `npx cf auth login`)               |

To see the 3D board without playing, open `/dev/board` on the dev server. It has sample matches and both views, and is not part of the build.

To try the API by hand, open `bruno/` in Bruno. Or start the dev server and run `npx @usebruno/cli run rooms --env local` from that folder. In a worktree, add `--env-var base=<the address npm run dev prints>`.

## Where things live

- `src/shared/`: the rules, as plain TypeScript. Runs on the server, in the browser and in tests.
  - `protocol.ts`: every message between client and server
  - `names.ts`: every hero, board, god, minigame, boon, fate and money name. Rename things here.
  - `board/`: a whole match. `rules.ts` plays an action, `events.ts` lists what can happen, `bot.ts` picks an action. `economy.ts` has every balance number.
  - `boards/`: the board ids
  - `minigames/`: what each minigame has to provide
- `src/server/`: `worker.ts` routes requests, `room.ts` is one game room.
- `src/client/`: `net/` is the connection, `ui/` is menus.
  - `scene/`: the renderer, models, heroes and hound, with no idea of the board, so minigames can use them
  - `board/`: River Styx. `view.tsx` is the component, `board.ts` is what animations move.
  - `glyphs.ts`: the emblems of heroes and spaces
- `blender/`: the scripts that sculpt every model. `sh blender/build.sh` rebuilds them (needs Blender 5.3).
- `docs/decisions/`: why it is built this way.
- `docs/linting.md`: how code is checked, and how to add a rule. `docs/retro-log.md` has the mistakes behind them.

## License

None yet. You are welcome to read the code, but all rights are reserved.
