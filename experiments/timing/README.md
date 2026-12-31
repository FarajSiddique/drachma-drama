# Timing test

Four dots, moved by a Durable Object 30 times a second. It answers one question: is Cloudflare steady enough for minigames? The answer is in [decision 1](../../docs/decisions/0001-durable-objects.md).

It deploys as its own Worker, `drachma-drama-timing`, so it can be deleted without touching the game.

```sh
cd experiments/timing
npx vite                                             # http://localhost:5191
npx vite build && npx cf deploy --prebuilt
node measure.ts <url> [minutes] [rooms] [places]     # places: near, enam, wnam, weur, apac
```

Open the page to play it with friends. Add `?place=weur` to put a new room in Europe.

**Mind the allowance.** One full room uses about 360 requests a minute out of the account's 100,000 a day, which is shared with every other Worker on the account.

**Reading `measure.ts`:** `freezes` lists every wait over 100 ms between updates. All four players of one room freezing together means that room stalled. Several rooms at once means this computer or its route to Cloudflare.
