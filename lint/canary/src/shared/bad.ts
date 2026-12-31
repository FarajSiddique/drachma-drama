import type { Vector3 } from "three"; // expect: no-restricted-imports
import { draw } from "../client/bad.ts"; // expect: no-restricted-imports no-cycle

type Phase = { kind: "roll" } | { kind: "over" };

export const roll = (): number => 1 + Math.floor(Math.random() * 6); // expect: shared-is-repeatable
export const mine = (seat: number): boolean => seat === 0; // expect: no-fixed-seat
export const seated = (seat: number | null): string => (seat ? "yes" : "no"); // expect: strict-boolean-expressions
export const free = (seat: number): boolean => !seat; // expect: strict-boolean-expressions
export const parsed = (text: string): Phase => JSON.parse(text) as Phase; // expect: no-unsafe-type-assertion
export const first = (list: string[]): string => list[0]!; // expect: no-non-null-assertion
export const loose = (value: any): Vector3 => draw(value); // expect: no-explicit-any no-unsafe-argument

export function describe(phase: Phase): string {
  switch (phase.kind) { // expect: switch-exhaustiveness-check
    case "roll":
      return "Rolling";
  }
  return "";
}

// @ts-expect-error expect: explain-disabled-rules
export const wrong: number = "text";
