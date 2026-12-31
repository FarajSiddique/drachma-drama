import * as T from "three";
import { HEROES, type Seat } from "../../shared/heroes.ts";
import type { Space } from "../../shared/board/spaces.ts";
import { HERO_GLYPHS, SPACE_MARKS, type Mark } from "../match/icons.ts";
import { flame } from "../scene/elements.ts";
import { glowMesh, inked, toon } from "../scene/ink.ts";
import { item } from "../scene/math.ts";
import { solid } from "../scene/models.ts";
import { GILT } from "../scene/palette.ts";
import { shrine } from "../scene/props.ts";
import { release } from "../scene/stage.ts";
import { badge, medallion } from "./medallion.ts";
import { PLOTS, SIDES, SPACE_FACE, SPACE_GOLD, SPACE_STONE, SPOTS } from "./styx.ts";

/** Shapes and pictures that many spaces use, made once for each board. */
export class SpaceKit {
  private readonly drum = inked([solid("space", [SPACE_STONE, GILT])], 2.8);
  private readonly altar = inked([solid("altar", [SPACE_STONE, [SPACE_GOLD, SPACE_FACE[1]]])], 2.4);
  private readonly faceShape = new T.CircleGeometry(1.24, 40).rotateX(-Math.PI / 2);
  private readonly rimShape = new T.TorusGeometry(1.42, 0.055, 6, 48).rotateX(Math.PI / 2);
  private readonly badgeShape = new T.CircleGeometry(0.48, 32);
  private readonly faces = new Map<string, T.Material>();
  private readonly badges = HEROES.map(
    ({ id, color }) => new T.MeshBasicMaterial({ map: badge(HERO_GLYPHS[id], color), fog: false }),
  );

  /** The stone drum and its painted face. */
  base(mark: Mark): T.Object3D {
    let paint = this.faces.get(mark.glyph);
    if (!paint) {
      const { map, glow } = medallion(mark);
      paint = toon({ map, glowMap: glow, glow: "#666", rough: 0.3 });
      this.faces.set(mark.glyph, paint);
    }
    const face = new T.Mesh(this.faceShape, paint);
    face.receiveShadow = true;
    face.position.y = 0.012;
    return new T.Group().add(this.drum.clone(), face);
  }
  plinth(): T.Object3D {
    return this.altar.clone();
  }
  rim(): ReturnType<typeof glowMesh> {
    const rim = glowMesh(this.rimShape, "#fff", 1);
    rim.position.y = -0.02;
    return rim;
  }
  badge(): T.Mesh {
    return new T.Mesh(this.badgeShape, this.badges);
  }
  badgeOf(owner: Seat): T.Material {
    return item(this.badges, owner);
  }
  /** The unused originals and spare badges are in no scene, so the stage cannot free them. */
  dispose(): void {
    for (const material of this.badges) {
      material.map?.dispose();
      material.dispose();
    }
    this.badgeShape.dispose();
  }
}

/** One space of the path, with whatever its owner has built. */
export class SpaceModel {
  readonly root = new T.Group();
  /** The shrine or temple, for animating. Null while nobody owns it. */
  building: T.Group | null = null;
  private readonly kit: SpaceKit;
  private readonly rim: ReturnType<SpaceKit["rim"]>;
  private readonly badge: T.Mesh;
  private readonly ember: T.Object3D | null = null;
  private readonly spot: number;
  private built = "";

  constructor(kit: SpaceKit, spot: number, space: Space) {
    this.kit = kit;
    this.spot = spot;
    const base = kit.base(space.kind === "shrine" ? item(SIDES, space.side) : SPACE_MARKS[space.kind]);
    this.rim = kit.rim();
    this.badge = kit.badge();
    this.rim.visible = this.badge.visible = false;
    const top = new T.Group().add(base, this.rim);
    top.position.set(...item(SPOTS, spot));
    this.root.add(top, this.badge);
    if (space.kind === "shrine") {
      const plinth = kit.plinth();
      plinth.position.set(...item(PLOTS, spot));
      const { color, dark } = item(SIDES, space.side);
      this.ember = flame(0.42, [dark, color, "#fff6e0"]);
      this.ember.position.y = 0.36;
      this.root.add(plinth.add(this.ember));
    }
  }

  show(space: Space): void {
    if (space.kind !== "shrine") return;
    const build = `${space.owner} ${space.level}`;
    if (build === this.built) return;
    this.built = build;
    this.building?.removeFromParent();
    this.building?.traverse(release);
    this.building = null;
    const { owner } = space;
    this.rim.visible = this.badge.visible = owner !== null;
    if (this.ember) this.ember.visible = owner === null;
    if (owner === null) return;
    const hero = HEROES[owner];
    this.building = shrine(hero, space.level);
    const [x, y, z] = item(PLOTS, this.spot);
    this.building.position.set(x, y - 0.02, z);
    this.building.rotation.y = x * -0.018;
    this.root.add(this.building);
    this.rim.material.color.set(hero.color).multiplyScalar(2.1);
    this.badge.material = this.kit.badgeOf(owner);
  }

  /** Turns the badge to the camera, and brings it forward so the rim behind never cuts into it. */
  face(camera: T.Camera): void {
    const [x, y, z] = item(SPOTS, this.spot);
    this.badge.quaternion.copy(camera.quaternion);
    this.badge.position
      .set(0, 0, 0.7)
      .applyQuaternion(camera.quaternion)
      .add(new T.Vector3(x, y - 0.12, z + 1.5));
  }
}
