/** Every number that decides how a round feels. Seconds, and units where a hero is about 0.95 wide. */
export const HOUND = {
  duration: 55,
  hearts: 3,
  /** Nothing can hurt or shove you for this long after losing a heart. */
  safe: 1.5,
  /** An ellipse, given as half its width and half its depth. `z` is its middle, and grows towards the camera. */
  arena: { x: 11, z: 6.4, middle: 2 },
  body: 0.95,
  walk: { speed: 6.6, grip: 15 },
  dash: { speed: 21, time: 0.2, wait: 0.75 },
  strike: {
    time: 1 / 3,
    /** From the button to the hit. */
    windUp: 0.1,
    reach: 2.5,
    /** How far off to the side it still hits, as a cosine: 1 is straight ahead only, 0 is a half circle. */
    arc: 0.15,
    /** Walking speed while swinging. */
    slow: 0.35,
    lunge: 3,
  },
  /** `again` is how long before the same hero can be shoved once more, so three players cannot pin one. */
  shove: { speed: 13.5, stun: 0.5, again: 1 },
  /** Being hit by fire or a rock. */
  burn: { speed: 7, stun: 0.35 },
  /** How quickly being knocked wears off, per second. */
  drag: 5,
  /** Only a stunned hero moving faster than this goes over the edge. Everyone else stops at it. */
  fall: { speed: 4.2, time: 0.4 },
  attack: {
    first: 1.6,
    /** The hound speeds up until this many seconds in. Pairs below are the values at the start and from then on. */
    fullSpeedAt: 45,
    every: [2.1, 1.15],
    warning: [1.15, 0.75],
    /** Seen but harmless for this long, so a player with some lag is not hit by what they dodged on their screen. */
    grace: 0.1,
    lane: { time: 0.87, width: [1.15, 1.5] },
    rock: { time: 0.3, radius: 2.1, count: [2, 5], stagger: 0.12 },
    /** The hound's three heads, `spread` apart. */
    heads: { z: -5, spread: 3.1 },
  },
  bot: {
    /** Share of attacks a bot does not notice. */
    misses: 0.16,
    /** On average. In between, it keeps going the same way. */
    thinkEvery: 4 / 30,
    dash: 0.45,
    strike: 0.3,
    chase: 0.25,
  },
} as const;
