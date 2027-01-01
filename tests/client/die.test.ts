import "./canvas.ts";
import { type BufferGeometry, Color, PerspectiveCamera, Vector3 } from "three";
import { beforeAll, expect, test } from "vitest";
import { Die } from "../../src/client/scene/die.ts";
import { isMesh } from "../../src/client/scene/kinds.ts";
import { loadModels } from "./models.ts";

beforeAll(loadModels);

/** Where spots can be, across and up. */
const ROWS = [-0.2, 0, 0.2];

/** Counts the dark spots on the side that faces the camera. */
function pips(die: Die): number {
  const [body] = die.root.children;
  if (!body || !isMesh(body)) throw new Error("The die has no body");
  die.root.updateMatrixWorld(true);
  const geo: BufferGeometry = body.geometry;
  const [position, color] = [geo.getAttribute("position"), geo.getAttribute("color")];
  const [at, paint] = [new Vector3(), new Color()];
  const isDark = (x: number, y: number): boolean => {
    let [dark, all] = [0, 0];
    for (let i = 0; i < position.count; i++) {
      at.fromBufferAttribute(position, i).applyMatrix4(body.matrixWorld);
      if (at.z < 0.3 || Math.hypot(at.x - x, at.y - y) > 0.06) continue;
      paint.fromBufferAttribute(color, i);
      all++;
      if (paint.r + paint.g + paint.b < 1) dark++;
    }
    return dark > all / 2;
  };
  return ROWS.flatMap((x) => ROWS.filter((y) => isDark(x, y))).length;
}

test("the die shows the number that was rolled", () => {
  const die = new Die();
  const camera = new PerspectiveCamera();
  const shown = [1, 2, 3, 4, 5, 6].map((rolled) => {
    die.show(rolled, camera);
    return pips(die);
  });
  expect(shown).toEqual([1, 2, 3, 4, 5, 6]);
});
