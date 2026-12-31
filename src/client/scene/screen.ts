import * as T from "three";
import { calm } from "./calm.ts";
import { releaseKept } from "./kept.ts";
import { clamp } from "./math.ts";
import { sweep } from "./post.ts";
import { QualityControl } from "./quality.ts";
import type { Stage } from "./stage.ts";

/** A scene the screen can show: the board, or a minigame. */
export interface View {
  readonly stage: Stage;
  /** Moves things before each picture. Both are in seconds. */
  frame(dt: number, time: number): void;
  resize?(width: number, height: number): void;
  /** Called when it comes on screen, and when something else replaces it. */
  shown?(on: boolean): void;
}

interface Sweep {
  /** When it hides everything, on the clock of `performance.now()`. */
  coversAt: number;
  /** Milliseconds from its first flame until then, and again until it has gone. */
  half: number;
}

const MAX_WIDTH = 1920;

/**
 * The one renderer on the page. It draws whichever view it was last given, so the board can stay ready while a minigame
 * is on. Browsers allow few renderers, and each new one builds every shader again.
 */
export class Screen {
  readonly renderer: T.WebGLRenderer;
  private readonly parent: HTMLElement;
  private readonly control = new QualityControl();
  private readonly sizes: ResizeObserver;
  private view: View | null = null;
  private last = 0;
  private fire: Sweep | null = null;

  /** Throws when the browser cannot draw 3D. */
  constructor(parent: HTMLElement) {
    this.parent = parent;
    this.renderer = new T.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.renderer.toneMapping = T.NeutralToneMapping;
    parent.prepend(this.renderer.domElement);
    this.sizes = new ResizeObserver(() => this.fit());
    this.sizes.observe(parent);
    document.addEventListener("visibilitychange", this.settle);
    this.renderer.setAnimationLoop((now) => this.draw(now));
  }

  show(view: View): void {
    if (view === this.view) return;
    this.view?.shown?.(false);
    this.view = view;
    this.control.settle();
    this.fit();
    view.shown?.(true);
  }

  /** Fire sweeps over whatever is on screen. Change views at `coversAt`, and nobody sees the cut. */
  sweep(fire: Sweep): void {
    this.fire = fire;
  }
  /** Whether any of the fire shows right now. */
  get burning(): boolean {
    return this.fire !== null && Math.abs(performance.now() - this.fire.coversAt) < this.fire.half;
  }
  /** Calls it off, unless it already covers the screen and has to open again. */
  stopSweep(): void {
    if (this.fire && performance.now() < this.fire.coversAt) this.fire = null;
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    document.removeEventListener("visibilitychange", this.settle);
    this.sizes.disconnect();
    releaseKept();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private readonly settle = (): void => this.control.settle();

  private fit(): void {
    const { clientWidth: width, clientHeight: height } = this.parent;
    if (!this.view || width === 0 || height === 0) return;
    const { quality } = this.control;
    const ratio = Math.min(devicePixelRatio, MAX_WIDTH / width, 2) * quality.scale;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.view.stage.resize(width, height, ratio);
    this.view.stage.setQuality(quality);
    this.view.resize?.(width, height);
  }

  private draw(now: number): void {
    const elapsed = now - this.last;
    this.last = now;
    if (!this.view) return;
    if (this.control.frame(elapsed)) this.fit();
    // after a long pause, carry on from where things were
    this.view.frame(Math.min(0.05, elapsed / 1000), now / 1000);
    sweep.value.set(
      this.fire ? 1 + clamp((now - this.fire.coversAt) / this.fire.half, -1, 1) : 0,
      calm.matches ? 1 : 0,
    );
    this.view.stage.render(now / 1000);
  }
}
