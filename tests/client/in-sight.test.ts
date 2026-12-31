import {
  BufferAttribute,
  BufferGeometry,
  Mesh,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector3,
  type Object3D,
} from "three";
import { beforeAll, expect, test, vi } from "vitest";
import { CameraRig } from "../../src/client/board/camera.ts";
import { place } from "../../src/client/board/places.ts";
import { scenery, theHound } from "../../src/client/board/scenery.ts";
import { SpaceKit, SpaceModel } from "../../src/client/board/space.ts";
import { Hero } from "../../src/client/scene/hero.ts";
import { isMesh, isSkinned } from "../../src/client/scene/kinds.ts";
import { addModel } from "../../src/client/scene/models.ts";
import type { MatchState } from "../../src/shared/board/match.ts";
import { createMatch } from "../../src/shared/board/rules.ts";
import { SPACE_COUNT } from "../../src/shared/board/spaces.ts";

// The models are real. Only the pictures painted on them are missing, because Node has no canvas.
vi.hoisted(() => {
  const paint: object = new Proxy(() => paint, {
    get: (_, key) => (key === Symbol.toPrimitive ? () => 1 : paint),
    set: () => true,
    apply: () => paint,
  });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => paint }) });
  vi.stubGlobal("Path2D", vi.fn());
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});

/** How much of the hero has to show. A temple's edge or a flame may cover the rest. */
const ENOUGH = 0.75;
/** Points tested on each hero. */
const POINTS = 20;

const FILES = import.meta.glob<string>("../../src/client/scene/models/*.glb", {
  query: "?url&inline",
  import: "default",
  eager: true,
});
beforeAll(async () => {
  for (const [path, url] of Object.entries(FILES)) {
    const response = await fetch(url);
    await addModel(path.slice(path.lastIndexOf("/") + 1, -".glb".length), await response.arrayBuffer());
  }
});

/** A figure as an ordinary mesh, in the pose it holds now. Working out a skeleton again for every ray is slow. */
function still(figure: Object3D): Mesh {
  figure.updateMatrixWorld(true);
  const skin = figure.getObjectByName("skin");
  if (!skin || !isSkinned(skin)) throw new Error("This figure has no skin");
  const points = Array.from({ length: skin.geometry.getAttribute("position").count }, (_, i) =>
    skin.getVertexPosition(i, new Vector3()).applyMatrix4(skin.matrixWorld),
  );
  return new Mesh(new BufferGeometry().setFromPoints(points).setIndex(skin.geometry.index));
}

/** 300 triangles, as numbers. */
const PIECE = 300 * 9;
/** A mesh in small pieces. A ray skips a piece it does not come near, but checks every triangle of one it does. */
function pieces(mesh: Mesh): Mesh[] {
  const { geometry } = mesh;
  const flat = (geometry.index ? geometry.toNonIndexed() : geometry).getAttribute("position").array;
  return Array.from({ length: Math.ceil(flat.length / PIECE) }, (_, i) => {
    const part = new BufferAttribute(flat.slice(i * PIECE, (i + 1) * PIECE), 3);
    const piece = new Mesh(new BufferGeometry().setAttribute("position", part), mesh.material);
    piece.applyMatrix4(mesh.matrixWorld);
    return piece;
  });
}

/** Everything that could be in the way when every shrine is a temple. */
function fullBoard(match: MatchState): Scene {
  const scene = new Scene().add(...scenery(), still(theHound().root));
  const kit = new SpaceKit();
  match.spaces.forEach((space, i) => {
    const model = new SpaceModel(kit, i, space);
    if (space.kind === "shrine") model.show({ ...space, owner: 1, level: 2 });
    scene.add(model.root);
  });
  scene.updateMatrixWorld(true);
  const meshes: Mesh[] = [];
  scene.traverse((o) => {
    if (isMesh(o)) meshes.push(o);
  });
  const board = new Scene().add(...meshes.flatMap(pieces));
  board.updateMatrixWorld(true);
  return board;
}

test("the close view shows the hero whose turn it is, on every space", () => {
  const start = createMatch("styx", () => 0);
  const scene = fullBoard(start);
  const hidden: string[] = [];
  for (let at = 0; at < SPACE_COUNT; at++) {
    const [first, ...others] = start.players;
    const hero = new Hero("spear");
    const spot = place({ ...start, turn: 0, players: [{ ...first, at }, ...others] }, 0);
    hero.root.position.set(...spot.at);
    hero.root.rotation.y = spot.turn;

    const [rig, camera] = [new CameraRig(), new PerspectiveCamera()];
    // the narrowest window
    rig.size = { width: 1024, height: 768 };
    camera.aspect = 1024 / 768;
    rig.follow = hero.root;
    rig.cut();
    rig.frame(camera, 0, 0);

    const body = still(hero.root).geometry.getAttribute("position");
    const seen = Array.from({ length: POINTS }, (_, i) => {
      const point = new Vector3().fromBufferAttribute(body, Math.floor((i / POINTS) * body.count));
      const toward = point.clone().sub(camera.position);
      const ray = new Raycaster(camera.position, toward.clone().normalize(), 0, toward.length() - 0.05);
      const { x, y } = point.project(camera);
      return Math.abs(x) < 1 && Math.abs(y) < 1 && ray.intersectObject(scene).length === 0;
    }).filter(Boolean).length;
    if (seen / POINTS < ENOUGH) hidden.push(`space ${at}: ${Math.round((seen / POINTS) * 100)}% shows`);
  }
  expect(hidden).toEqual([]);
}, 30_000);
