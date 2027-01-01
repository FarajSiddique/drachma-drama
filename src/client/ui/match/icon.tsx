import { HEROES, type Seat } from "../../../shared/heroes.ts";
import { GLYPHS, type Glyph } from "../../match/icons.ts";
import { portrait } from "../../match/people.ts";

export function Icon({ glyph, color }: { glyph: Glyph; color?: string }) {
  return (
    <svg class="icon" viewBox="0 0 100 100" aria-hidden="true" style={{ color }}>
      <path fill="currentColor" fill-rule="evenodd" d={GLYPHS[glyph]} />
    </svg>
  );
}

export function Face({ seat }: { seat: Seat }) {
  return <img class="face" src={portrait(seat)} alt="" style={{ background: HEROES[seat].dark }} />;
}

const PIPS: Record<number, readonly (readonly [number, number])[]> = {
  1: [[50, 50]],
  2: [
    [27, 27],
    [73, 73],
  ],
  3: [
    [25, 25],
    [50, 50],
    [75, 75],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};
/** Null is a die that has not landed. */
export function Die({ value }: { value: number | null }) {
  return (
    <svg class="die" viewBox="0 0 100 100" role="img" aria-label={value === null ? "Rolling" : String(value)}>
      <rect x="4" y="4" width="92" height="92" rx="16" />
      {PIPS[value ?? 0]?.map(([x, y]) => (
        <circle key={`${x} ${y}`} cx={x} cy={y} r={value === 1 ? 14 : 9} class={value === 1 ? "one" : ""} />
      ))}
    </svg>
  );
}
