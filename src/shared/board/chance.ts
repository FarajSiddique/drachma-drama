/** From 0 up to but not including 1, like Math.random. The server passes the real one, tests pass a fixed one. */
export type Random = () => number;

export const die = (random: Random): number => 1 + Math.floor(random() * 6);

export function pick<T>(items: readonly T[], random: Random): T {
  const [found] = items.slice(Math.floor(random() * items.length));
  if (found === undefined) throw new Error("Nothing to pick from");
  return found;
}

export function shuffle<T>(items: readonly T[], random: Random): T[] {
  return items
    .map((item) => ({ item, order: random() }))
    .toSorted((a, b) => a.order - b.order)
    .map(({ item }) => item);
}
