import { HEROES } from "../../src/shared/heroes.ts";
import { isRoomCode } from "../../src/shared/protocol.ts";
import { PlayerLink } from "./player.ts";

const el = (id: string): HTMLElement => document.getElementById(id)!;
const canvas = el("arena") as HTMLCanvasElement;
const context = canvas.getContext("2d")!;

const held = new Set<string>();
addEventListener("keydown", (event) => {
  if (event.key.startsWith("Arrow")) event.preventDefault();
  held.add(event.code);
});
addEventListener("keyup", (event) => held.delete(event.code));
addEventListener("blur", () => held.clear());
const down = (...codes: string[]): number => (codes.some((code) => held.has(code)) ? 1 : 0);

async function roomCode(): Promise<string> {
  const code = location.pathname.slice(1).toUpperCase();
  if (isRoomCode(code)) return code;
  const response = await fetch(`/api/rooms${location.search}`, { method: "POST" });
  const created = (await response.json()) as { code: string };
  history.replaceState(null, "", `/${created.code}`);
  return created.code;
}

const code = await roomCode();
const link = new PlayerLink(
  `${location.origin.replace("http", "ws")}/api/rooms/${code}/socket`,
  () => [down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft"), down("KeyS", "ArrowDown") - down("KeyW", "ArrowUp")],
  () => document.hidden,
);
el("copy").addEventListener("click", () => void navigator.clipboard.writeText(location.href));

// Dots are drawn exactly where the last snapshot put them. The game will predict and smooth; this shows the raw feed.
function draw(): void {
  requestAnimationFrame(draw);
  const width = (canvas.width = canvas.clientWidth * devicePixelRatio);
  const height = (canvas.height = canvas.clientHeight * devicePixelRatio);
  context.fillStyle = "#241a30";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#34263f";
  for (let i = 1; i < 12; i++) context.fillRect((width * i) / 12, 0, devicePixelRatio, height);
  link.snapshot?.dots.forEach((dot, seat) => {
    if (dot.seq < 0) return;
    context.beginPath();
    context.arc(dot.x * width, dot.y * height, 22 * devicePixelRatio, 0, Math.PI * 2);
    context.fillStyle = HEROES[seat]!.color;
    context.fill();
    if (seat !== link.seat) return;
    context.lineWidth = 4 * devicePixelRatio;
    context.strokeStyle = "#f4ead8";
    context.stroke();
  });
}
draw();

setInterval(() => {
  const gaps = link.gaps.summary();
  el("ping").textContent = `${link.ping.summary().p50} ms`;
  el("input").textContent = `${link.input.summary().p50} ms`;
  el("hitches").textContent = String(gaps.over100);
  el("longest").textContent = `${gaps.max} ms`;
  el("hint").textContent = link.closed
    ? link.seat === -1
      ? "This room is full or no longer exists."
      : `Disconnected: ${link.closed.reason || `code ${link.closed.code}`}. Reload to try again.`
    : `Room ${code}. Move with WASD or the arrow keys. Yours has the white ring.`;
}, 500);
