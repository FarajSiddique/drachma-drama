import { signal } from "@preact/signals";

/** Share of the models that are ready, from 0 to 1. */
export const progress = signal(0);

const FILES = import.meta.glob<string>("./models/*.glb", { query: "?url", import: "default", eager: true });
/** Waits before the second and third try. */
const WAITS = [500, 2000];

/** Runs it again when it fails, because one bad moment on the network should not cost a player the match. */
export async function retry<X>(run: () => Promise<X>): Promise<X> {
  for (const wait of WAITS) {
    try {
      return await run();
    } catch {
      await new Promise((done) => {
        setTimeout(done, wait);
      });
    }
  }
  return run();
}

async function download(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.arrayBuffer();
}

async function loadAll(): Promise<void> {
  const files = Object.entries(FILES);
  // the code that unpacks the models counts as one more file
  const code = retry(() => import("./models.ts"));
  let done = 0;
  const count = (): void => {
    done++;
    progress.value = done / (files.length + 1);
  };
  await Promise.all([
    code.then(count),
    ...files.map(async ([path, url]) => {
      const bytes = await retry(() => download(url));
      const { addModel } = await code;
      await addModel(path.slice("./models/".length, -".glb".length), bytes);
      count();
    }),
  ]);
}

let started: Promise<void> | null = null;
/** Fetches every model, once. The lobby calls it early, so they are usually ready when the match starts. */
export function loadModels(): Promise<void> {
  started ??= loadAll();
  return started;
}
