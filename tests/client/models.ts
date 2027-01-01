import { addModel } from "../../src/client/scene/models.ts";

const FILES = import.meta.glob<string>("../../src/client/scene/models/*.glb", {
  query: "?url&inline",
  import: "default",
  eager: true,
});

/** The real models, unpacked in Node. A test that uses them has to import `canvas.ts` first. */
export async function loadModels(): Promise<void> {
  for (const [path, url] of Object.entries(FILES)) {
    const response = await fetch(url);
    await addModel(path.slice(path.lastIndexOf("/") + 1, -".glb".length), await response.arrayBuffer());
  }
}
