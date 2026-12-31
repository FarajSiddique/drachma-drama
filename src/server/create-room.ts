import { ROOM_CODE_LENGTH, ROOM_CODE_LETTERS } from "../shared/protocol.ts";

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH));
  return Array.from(bytes, (b) => ROOM_CODE_LETTERS[b % ROOM_CODE_LETTERS.length]).join("");
}

/**
 * Tries a few codes, because one may be taken, and because the first rooms after a first deploy can fail with
 * Cloudflare's "internal error". A failed try may still have made its room, so each try uses a new code. Rooms nobody
 * joins delete themselves.
 */
export async function createRoom(create: (code: string) => Promise<boolean>): Promise<string | null> {
  for (let i = 0; i < 5; i++) {
    const code = randomCode();
    try {
      if (await create(code)) return code;
    } catch (error) {
      console.warn("Could not create a room", error);
      await scheduler.wait(100 * 2 ** i);
    }
  }
  return null;
}
