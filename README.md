# Drachma Drama

A browser board game for four friends. Claim shrines, charge tolls, fight over minigames and bankrupt each other across the River Styx, Mount Olympus or the Wine-Dark Sea.

![The lobby, with four heroes and three boards to pick from](docs/lobby.webp)

![Watching a rival decide whether to pay a toll](docs/match.webp)

**So far:** four people can play a whole match from their own screens, with bots in empty seats. The board is a flat stand-in until the 3D one arrives, and minigame places are drawn at random until the first minigame is built.

## Run it

Needs Node 22.19 or later.

```sh
npm install
npm run dev      # http://localhost:5190
```

| Command             | What it does                                                                   |
| ------------------- | ------------------------------------------------------------------------------ |
| `npm run check`     | Formatting, lint and types. Also runs before every commit                      |
| `npm run fix`       | Repair formatting and simple lint errors                                       |
| `npm test`          | Rules tests, and room tests inside the Workers runtime                         |
| `npm run sim`       | 20,000 matches between bots, to check the numbers in `economy.ts`              |
| `npm run sim:hound` | 1,000 minigame rounds between bots, to check `hound/tuning.ts`                 |
| `npm run e2e`       | Four real browsers in one room (first time: `npx playwright install chromium`) |
| `npm run deploy`    | Build and deploy to Cloudflare (first time: `npx cf auth login`)               |

To try the API by hand, open `bruno/` in Bruno. Or start the dev server and run `npx @usebruno/cli run rooms --env local` from that folder.

## Where things live

- `src/shared/`: the rules, as plain TypeScript. Runs on the server, in the browser and in tests.
  - `protocol.ts`: every message between client and server
  - `names.ts`: every hero, board, god, minigame, boon, fate and money name. Rename things here.
  - `board/`: a whole match. `rules.ts` plays an action, `events.ts` lists what can happen, `bot.ts` picks an action. `economy.ts` has every balance number, and `pace.ts` how long everything takes to show.
  - `boards/`: the board ids
  - `minigames/`: what each minigame has to provide
- `src/server/`: `worker.ts` routes requests, `room.ts` is one game room, `saved.ts` is what it stores and what it waits for.
- `src/client/`: `net/` is the connection, `match/` plays events and words the cards, `ui/` is what you see.
- `docs/decisions/`: why it is built this way.
- `docs/linting.md`: how code is checked, and how to add a rule. `docs/retro-log.md` has the mistakes behind them.

## License

None yet. You are welcome to read the code, but all rights are reserved.
