import { expect, test } from "vitest";
import { Sweep } from "../../src/client/scene/sweep.ts";

const COVERED = 1;
const GONE = 2;

test("the fire keeps covering until the arena is there, however late the round starts", () => {
  const fire = new Sweep({ coversAt: 1000, half: 400, waits: 1500 });
  expect(fire.amount(600)).toBe(0);
  expect(fire.amount(1000)).toBe(COVERED);
  expect(fire.amount(1700)).toBe(COVERED);
  fire.open(1700);
  expect(fire.amount(1900)).toBe(1.5);
  expect(fire.amount(2100)).toBe(GONE);
});

test("the fire opens by itself when the arena never comes", () => {
  const fire = new Sweep({ coversAt: 1000, half: 400, waits: 1500 });
  expect(fire.amount(2500)).toBe(COVERED);
  expect(fire.amount(2900)).toBe(GONE);
});

test("a view that is ready early does not open the fire before it covers", () => {
  const fire = new Sweep({ coversAt: 1000, half: 400, waits: 1500 });
  fire.open(800);
  expect(fire.amount(800)).toBe(0.5);
  expect(fire.amount(1000)).toBe(COVERED);
  expect(fire.amount(1400)).toBe(GONE);
});
