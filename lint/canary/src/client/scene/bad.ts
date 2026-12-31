import { SEATS } from "../../shared/seats.ts";
import { Room } from "../../server/room.ts"; // expect: no-restricted-imports
import { Board } from "../board/board.ts"; // expect: no-restricted-imports
import { Hover } from "./../board/hover.ts"; // expect: no-restricted-imports
import { env } from "cloudflare:workers"; // expect: no-restricted-imports

export const parts = [SEATS, Room, Board, Hover, env];
