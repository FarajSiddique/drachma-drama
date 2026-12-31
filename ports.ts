import { createHash } from "node:crypto";
import { statSync } from "node:fs";

/**
 * The main checkout uses 5190. Every worktree gets a port of its own from its path, because several run at once and a
 * page or a test must never be answered by another branch's code. In a worktree `.git` is a file, not a folder.
 */
function devPort(): number {
  const root = import.meta.dirname;
  if (statSync(`${root}/.git`).isDirectory()) return 5190;
  return 20_000 + (createHash("sha256").update(root).digest().readUInt16BE() % 10_000) * 2;
}

export const DEV_PORT = devPort();
/** The tests start their own server, so `npm run dev` can stay open. */
export const TEST_PORT = DEV_PORT + 1;
