interface Disposable {
  dispose(): void;
}
const kept = new Set<Disposable>();

/** Marks something that several scenes draw with, so closing one scene leaves it on the graphics card. */
export function keep<T extends Disposable>(thing: T): T {
  kept.add(thing);
  return thing;
}
export const isKept = (thing: Disposable): boolean => kept.has(thing);

/** Clears it all from the graphics card. Nothing breaks: three.js uploads each one again if it is drawn again. */
export function releaseKept(): void {
  for (const thing of kept) thing.dispose();
}
