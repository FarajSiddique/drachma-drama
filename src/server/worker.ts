import { ROOM_CODE_LENGTH, ROOM_CODE_LETTERS, isRoomCode, type CreatedRoom } from "../shared/protocol.ts";

export { Room } from "./room.ts";

const error = (status: number, message: string): Response => Response.json({ error: message }, { status });

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH));
  return Array.from(bytes, (b) => ROOM_CODE_LETTERS[b % ROOM_CODE_LETTERS.length]).join("");
}

/**
 * POST /api/rooms               create a room
 * GET  /api/rooms/:code         look one up
 * GET  /api/rooms/:code/socket  join it over a WebSocket
 */
export default {
  async fetch(request, _env, ctx) {
    const [api, rooms, code, action, ...rest] = new URL(request.url).pathname.split("/").filter(Boolean);
    if (api !== "api" || rooms !== "rooms" || rest.length > 0) return error(404, "Not found");

    if (code === undefined) {
      if (request.method !== "POST") return error(405, "Use POST to create a room");
      for (let i = 0; i < 5; i++) {
        const fresh = randomCode();
        if (await ctx.exports.Room.getByName(fresh).create(fresh)) {
          return Response.json({ code: fresh } satisfies CreatedRoom, { status: 201 });
        }
      }
      return error(503, "No free room code, try again");
    }

    if (request.method !== "GET") return error(405, "Use GET");
    if (!isRoomCode(code)) return error(404, "No such room");
    const room = ctx.exports.Room.getByName(code);
    if (action === "socket") {
      if (request.headers.get("Upgrade") !== "websocket") return error(426, "Expected a WebSocket");
      return room.fetch(request);
    }
    if (action !== undefined) return error(404, "Not found");
    const view = await room.view();
    return view ? Response.json(view) : error(404, "No such room");
  },
} satisfies ExportedHandler;
