/** Fetches the font files a text needs and makes them ready, each under a name of its own, the same in the browser and in Node. */
import { fontPath, subsetFile, subsetsIn, type Subsets } from "./fonts";

export const FONT_HOST = "https://cdn.jsdelivr.net/npm/@fontsource-variable/";
export interface FontDoor { get(path: string): Promise<ArrayBuffer>; register(name: string, bytes: ArrayBuffer): Promise<void> | void }

export function fontKit(door: FontDoor): (faces: string[], text: string) => Promise<string> {
  const subsets = new Map<string, Promise<Subsets>>(), files = new Map<string, Promise<void>>();
  const once = <T>(map: Map<string, Promise<T>>, key: string, make: () => Promise<T>) => { let p = map.get(key); if (!p) { p = make(); map.set(key, p); p.catch(() => map.delete(key)); } return p; };
  return async (faces, text) => {
    const names = await Promise.all(faces.map(async (face) => {
      const ranges = await once(subsets, face, async () => JSON.parse(new TextDecoder().decode(await door.get(`${fontPath(face)}/unicode.json`))) as Subsets);
      return Promise.all(subsetsIn(ranges, text).map(async (subset) => {
        const name = `${face} ${subset.replace(/[[\]]/g, "")}`;
        await once(files, name, async () => { await door.register(name, await door.get(subsetFile(face, subset))); });
        return `"${name}"`;
      }));
    }));
    return [...names.flat(), "sans-serif"].join(", ");
  };
}
