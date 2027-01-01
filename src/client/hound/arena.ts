import { HEROES, SEATS, type Seat } from "../../shared/heroes.ts";
import { isOut, type HoundEvent } from "../../shared/minigames/hound/state.ts";
import type { Input } from "../../shared/minigames/minigame.ts";
import type { RoundView } from "../../shared/protocol.ts";
import { Effects } from "../scene/effects.ts";
import { STYX_LOOK } from "../scene/palette.ts";
import type { Screen, View } from "../scene/screen.ts";
import { Stage } from "../scene/stage.ts";
import { Actor } from "./actor.ts";
import { Attacks } from "./attacks.ts";
import { Controls } from "./controls.ts";
import { Labels } from "./labels.ts";
import { scenery, theHound } from "./place.ts";
import { celebrating, Session, type DrawnHero, type Picture } from "./session.ts";
import { aim } from "./view.ts";

/** How much a hit shakes and reddens the screen of someone who was part of it. */
const HITS = {
  burned: { shake: 1.2, flash: 0.45 },
  fell: { shake: 1.2, flash: 0.45 },
  shoved: { shake: 0.8, flash: 0.22 },
} as const;

/** Hound's arena. Give it every message of the round, and it plays and draws while it is on screen. */
export class Arena implements View {
  readonly stage: Stage;
  private readonly me: Seat;
  private readonly send: (input: Input & { seq: number }) => boolean;
  private readonly screen: Screen;
  private readonly context: WebGLRenderingContext | WebGL2RenderingContext;
  private readonly hound = theHound();
  private readonly attacks = new Attacks();
  private readonly effects = new Effects();
  private readonly actors: readonly { seat: Seat; actor: Actor }[];
  private readonly labels: Labels;
  private controls: Controls | null = null;
  private session: Session | null = null;
  private kind: RoundView["kind"] | null = null;
  private mayCheer = false;

  constructor(screen: Screen, parent: HTMLElement, me: Seat, send: (input: Input & { seq: number }) => boolean) {
    this.me = me;
    this.send = send;
    this.screen = screen;
    this.context = screen.renderer.getContext();
    this.stage = new Stage(screen.renderer, {
      look: { ...STYX_LOOK, near: 30, far: 70 },
      center: [0, 0, -1],
      reach: 17,
    });
    this.actors = SEATS.map((seat) => ({ seat, actor: new Actor(seat, seat === me) }));
    this.labels = new Labels(parent, me);
    this.labels.show(false);
    this.stage.scene.add(
      ...scenery(),
      this.hound.root,
      this.attacks.root,
      this.effects.root,
      ...this.actors.map(({ actor }) => actor.root),
    );
    this.stage.warmUp();
  }

  /** What to call each hero, by seat. */
  setNames(names: readonly string[]): void {
    this.labels.setNames(names);
  }

  /** Whether the winner cheers yet. The message that names them comes before the results may show. */
  letCheer(on: boolean): void {
    this.mayCheer = on;
  }

  /** Every message about the round, in order. Null when there is no round, or after losing the connection. */
  receive(view: RoundView | null): void {
    if (!view) {
      this.session = this.kind = null;
      return;
    }
    if (!this.session || (view.kind === "ready" && this.kind !== "ready")) this.begin(view);
    this.kind = view.kind;
    this.session?.receive(view, performance.now());
  }

  private begin(view: RoundView): void {
    this.session = new Session(this.me);
    this.attacks.clear();
    if (view.kind === "over") return;
    for (const { seat, actor } of this.actors) actor.reset(view.state.fighters[seat].face);
  }

  frame(dt: number, time: number): void {
    const now = time * 1000;
    const { controls, session } = this;
    // with nothing to see, a bot plays better than someone pressing keys blindly
    if (this.context.isContextLost()) controls?.read();
    else if (controls) session?.advance(now, () => controls.read(), this.send);
    const picture = session?.picture(now, dt) ?? null;
    if (picture) this.draw(picture, dt, time);
    // page elements would float on top of the fire
    this.labels.show(!this.screen.burning);
    this.hound.update(time, dt, picture ? this.attacks.heads(picture.tick) : []);
    this.effects.frame(dt);
  }

  private draw({ heroes: last, attacks, tick, events, winner }: Picture, dt: number, time: number): void {
    const cheers = (seat: Seat): boolean => this.mayCheer && winner === seat;
    const heroes = last.map((hero) => (cheers(hero.seat) ? celebrating(hero) : hero));
    this.attacks.frame(attacks, tick, dt, this.effects, this.stage);
    for (const { seat, actor } of this.actors) {
      const drawn = heroes[seat];
      if (drawn) actor.frame(drawn, { dt, time, cheers: cheers(seat) }, this.effects);
    }
    for (const event of events) this.hit(event, heroes);
    this.labels.frame(
      heroes.map(({ seat, x, z, fighter }) => ({ seat, x, z, shown: !isOut(fighter) })),
      this.stage.camera,
    );
  }

  /** Sparks and a word for everyone. Only those who were part of it feel it. */
  private hit(event: HoundEvent, heroes: readonly DrawnHero[]): void {
    const hero = heroes[event.seat];
    if (!hero) return;
    const { x, z } = hero;
    const { color } = HEROES[event.seat];
    const { effects, labels } = this;
    switch (event.kind) {
      case "burned":
        effects.burst([x, 1, z], "#ff5a3c", { count: 28, speed: 6, up: 7 });
        labels.say("Burned", "#ff8a5c", [x, 2.6, z]);
        break;
      case "shoved":
        effects.burst([x, 1.1, z], "#fff0c8", { count: 16, speed: 7, up: 3 });
        labels.say("Shoved", "#fff0c8", [x, 2.6, z]);
        break;
      case "fell":
        labels.say("Fell", "#ff8a5c", [x, 1.6, z]);
        break;
      case "out":
        effects.burst([x, 1, z], color, { count: 50, speed: 5, up: 10, life: 1.1 });
        effects.ring([x, 0, z], color, 4, 0.8);
        labels.say("Out", color, [x, 2, z]);
        return;
    }
    const mine = event.seat === this.me || (event.kind === "shoved" && event.by.includes(this.me));
    if (!mine) return;
    const { shake, flash } = HITS[event.kind];
    this.stage.shake(shake);
    this.stage.flash("#ff2a1c", flash);
  }

  resize(width: number, height: number): void {
    aim(this.stage.camera, width / height);
    this.labels.resize(width, height);
  }

  shown(on: boolean): void {
    this.labels.show(on);
    this.controls?.dispose();
    this.controls = on ? new Controls(this.screen.renderer.domElement) : null;
    if (on) document.addEventListener("visibilitychange", this.rest);
    else document.removeEventListener("visibilitychange", this.rest);
  }
  private readonly rest = (): void => {
    if (document.hidden) this.session?.rest(this.send);
  };

  dispose(): void {
    this.shown(false);
    this.labels.dispose();
    this.stage.dispose();
  }
}
