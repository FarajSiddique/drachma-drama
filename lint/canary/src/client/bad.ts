import { Room } from "../server/room.ts"; // expect: no-restricted-imports
import { roll } from "../shared/bad.ts"; // expect: no-cycle

export function draw(seat: number): void {
  console.log(roll(), Room, seat); // expect: no-console
}
