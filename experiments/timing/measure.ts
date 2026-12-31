/**
 * Fills rooms with four players each and measures them for a while.
 *
 *   node experiments/timing/measure.ts <url> [minutes=1] [rooms per place=2] [places=near]
 */
import { TICK_RATE } from "../../src/shared/minigames/minigame.ts";
import { Gaps } from "./gaps.ts";
import { PlayerLink } from "./player.ts";
import type { RoomReport } from "./protocol.ts";

const [base = "http://localhost:5191", minutes = "1", perPlace = "2", places = "near"] = process.argv.slice(2);
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

interface Room {
  place: string;
  code: string;
  colo: string;
  links: PlayerLink[];
}

async function open(place: string): Promise<Room> {
  const response = await fetch(`${base}/api/rooms?place=${place}`, { method: "POST" });
  if (!response.ok) throw new Error(`Could not create a room: ${response.status} ${await response.text()}`);
  const { code, colo } = (await response.json()) as { code: string; colo: string };
  const url = `${base.replace("http", "ws")}/api/rooms/${code}/socket`;
  const wander = (seed: number) => (): [number, number] => {
    const t = Date.now() / 700 + seed;
    return [Math.round(Math.sin(t)), Math.round(Math.cos(t * 1.3))];
  };
  return { place, code, colo, links: [0, 1, 2, 3].map((seat) => new PlayerLink(url, wander(seat))) };
}

const rooms = await Promise.all(
  places.split(",").flatMap((place) => Array.from({ length: +perPlace }, () => open(place))),
);

const began = performance.now();

// If this process itself freezes, every room looks like it hitched. Recorded so that can be ruled out.
const own = new Gaps();
let last = performance.now();
const watch = setInterval(() => {
  const now = performance.now();
  own.add(now - last);
  last = now;
}, 1000 / TICK_RATE);

await wait(+minutes * 60_000);
clearInterval(watch);
const dropped = rooms.flatMap(({ code, links }) =>
  links.flatMap((l) => (l.closed ? [{ room: code, ...l.closed }] : [])),
);

const reports = await Promise.all(
  rooms.map(async ({ code }) => (await (await fetch(`${base}/api/rooms/${code}`)).json()) as RoomReport),
);
for (const link of rooms.flatMap((room) => room.links)) link.close();

const byPlace = places.split(",").map((place) => {
  const mine = rooms.filter((room) => room.place === place);
  const links = mine.flatMap((room) => room.links);
  const merged = (pick: (link: PlayerLink) => Gaps) => {
    const all = new Gaps();
    for (const link of links) all.merge(pick(link));
    return all.summary();
  };
  return { place, ping: merged((l) => l.ping), input: merged((l) => l.input), snapshotGaps: merged((l) => l.gaps) };
});
/**
 * Freezes that overlap in time are one event. Who froze says what caused it:
 * all four players of one room is that room, several rooms at once is this computer or the route to Cloudflare.
 */
interface Freeze {
  startedAfterSeconds: number;
  ms: number;
  rooms: Record<string, number>;
}
const freezes: Freeze[] = [];
let end = 0;
const hitches = rooms.flatMap((room) =>
  room.links.flatMap((link) => link.hitches.map((hitch) => ({ ...hitch, key: `${room.place} ${room.code}` }))),
);
for (const { from, to, key } of hitches.toSorted((a, b) => a.from - b.from)) {
  if (from >= end) freezes.push({ startedAfterSeconds: Math.round((from - began) / 1000), ms: 0, rooms: {} });
  const freeze = freezes.at(-1)!;
  freeze.rooms[key] = (freeze.rooms[key] ?? 0) + 1;
  freeze.ms = Math.max(freeze.ms, Math.round(to - from));
  end = Math.max(from >= end ? 0 : end, to);
}

const result = {
  minutes: +minutes,
  dropped,
  thisProcess: own.summary(),
  byPlace,
  rooms: rooms.map(({ place, code, colo }, i) => ({ place, code, colo, ticks: reports[i]!.ticks })),
  freezes,
};
console.log(JSON.stringify(result, null, 2));
process.exit(0);
