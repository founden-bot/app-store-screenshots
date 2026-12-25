/** What a raw screenshot is, from where it lies and how large it is: which screen, which language, which device. */
import type { Raw } from "./project";
import { deviceOf, languageOf } from "./stores";

export interface Found { path: string; width: number; height: number }
const DEVICE_WORD = /^(iphone|ios|ipad|ipados|android|pixel|galaxy|tablet|phone|mac|macos|desktop|duo|inner|outer|screenshot|simulator|screen|shot)$/i;
const ENDING = /\.[a-z0-9]+$/i;
const SKIP_FOLDER = /^(screenshots?|screens?|images?|raw|raws|store|app-?store|google-?play|play|fastlane|metadata|assets|phonescreenshots|seveninchscreenshots|teninchscreenshots)$/i;

/** A device's own name in front of a screen's, as fastlane's snapshot and people write it: "iPhone 17 Pro Max-01Home", "iPad Pro 13-inch (M5)-01Home", "Pixel_9-home", "tablet-7-home". */
const S = "[-_ ]", MODEL = new RegExp(`^((?:${[
  `(?:iphone|pixel)${S}?(?:\\d{1,2}[ae]?|se|x[rs]?|air|duo|tablet|fold)(?:${S}(?:pro|max|plus|mini|air|duo|xl|fold))*`,
  `ipad(?:${S}(?:pro|air|mini))?(?:${S}\\(?[\\d.]+${S}?inch\\)?)?`,
  `galaxy${S}(?:tab${S})?[a-z]?\\d{1,2}(?:${S}(?:ultra|plus|fe))*`,
  `(?:android${S})?tablet${S}?(?:7|10)(?:${S}?in(?:ch)?)?`,
  `(?:7|10)${S}?inch(?:${S}tablet)?`,
].join("|")})(?:${S}?\\([^)]*\\))*)${S}+(.+)$`, "i");
/** Screens that are only numbered ("iphone-1-light", "iphone-2-light") name no model, however far the numbers go. */
const NUMBERED = new RegExp(`^(iphone|pixel|tablet)${S}?0*1(?!\\d)`, "i");
/** Google Play keeps a set for 7-inch tablets beside the one for 10-inch ones; fastlane's folders say it in words. */
const inchesIn = (text: string): 7 | 10 | undefined => { const m = /(?:^|[^0-9a-z])(?:tablets?[-_ ]?(7|10)|(7|10)[-_ ]?in(?:ch(?:es)?)?|(seven|ten)inchscreenshots)(?![0-9a-z])/i.exec(text), n = m && (m[1] ?? m[2] ?? (/seven/i.test(m[3]) ? "7" : "10")); return n ? (Number(n) as 7 | 10) : undefined; };

export function readNames<F extends Found>(files: F[]): (F & Raw)[] {
  // fastlane's screengrab ends every name with the moment it was taken; the name before it is the screen's when each folder has it once.
  const stamped = new Map(files.flatMap((f) => { const m = /^(.*?)([^\\/]*[a-z][^\\/]*)[-_]\d{13}\.[a-z0-9]+$/i.exec(f.path); return m && !DEVICE_WORD.test(m[2]) ? [[f.path, m[2], `${m[1]}${m[2]}`] as const] : []; }).filter(([, , place], _, all) => all.filter((o) => o[2] === place).length === 1).map(([path, name]) => [path, name] as const));
  const parts = files.map((f) => {
    const all = f.path.split(/[\\/]/), file = stamped.get(f.path) ?? all.pop()!.replace(ENDING, "");
    if (stamped.has(f.path)) all.pop();
    const folder = all.filter((p) => p && !SKIP_FOLDER.test(p)), named = folder.map((p) => languageOf(p)).filter(Boolean).pop();
    return { f, file, named, inches: all.map(inchesIn).filter(Boolean).pop(), tokens: file.split(/[-_. ]+/).filter(Boolean) };
  });
  // "de_home.png", "home-de.png": a language in a file's name counts only when every file has one in that place, so that
  // "no-ads.png" and "it-works.png" are not Norwegian and Italian.
  const at = (from: "first" | "last") => parts.length > 1 && parts.every((p) => p.tokens.length > 1 && languageOf(p.tokens[from === "first" ? 0 : p.tokens.length - 1]));
  const first = at("first"), last = !first && at("last");
  const bare = parts.map(({ f, file, named, inches, tokens }) => {
    let name = file, language = named;
    if (first) { language ??= languageOf(tokens[0]); name = name.replace(/^[-_. ]*[^-_. ]+[-_. ]+/, ""); }
    if (last) { language ??= languageOf(tokens[tokens.length - 1]); name = name.replace(/[-_. ]+[^-_. ]+[-_. ]*$/, ""); }
    return { f, file, language, inches, name, model: MODEL.exec(name) };
  });
  // A model stands in front of several screens, or several models in front of one: anything else is a screen's own name.
  const numbered = new Set(bare.map((b) => NUMBERED.exec(b.name)?.[1].toLowerCase())), under = new Map<string, Set<string>>(), of = new Map<string, Set<string>>();
  const put = (map: Map<string, Set<string>>, key: string, value: string) => map.set(key, (map.get(key) ?? new Set()).add(value));
  for (const { model } of bare) if (model) { put(under, model[1].toLowerCase(), model[2].toLowerCase()); put(of, model[2].toLowerCase(), model[1].toLowerCase()); }
  const read = bare.map(({ f, file, language, inches, name, model }): F & Raw => {
    const real = model && !numbered.has(/^[a-z]*/i.exec(model[1])![0].toLowerCase()) && (under.get(model[1].toLowerCase())!.size > 1 || of.get(model[2].toLowerCase())!.size > 1);
    const rest = (real ? model[2] : name).split(/[-_. ]+/).filter(Boolean), kept = rest.filter((t) => !DEVICE_WORD.test(t));
    const said = (real ? inchesIn(model[1]) : undefined) ?? inches, seen = deviceOf(f.width, f.height, f.path), device = said && seen !== "ipad" ? "tablet" : seen;
    return { ...f, screen: (kept.length ? kept : rest).join("-") || file, ...(language ? { language: language.id } : {}), device, ...(said && device === "tablet" ? { inches: said } : {}) };
  });
  // One screen from two phones of a kind (an iPhone 17 Pro Max and an iPhone 17): the larger one draws every size.
  const best = new Map<string, F & Raw>();
  for (const raw of read) { const key = rawKey(raw), had = best.get(key); if (!had || raw.width * raw.height > had.width * had.height) best.set(key, raw); }
  return read.filter((raw) => best.get(rawKey(raw)) === raw);
}
/** Which screenshot this is: a second one with the same key takes its place. */
export const rawKey = (r: Raw) => [r.screen, r.device, r.inches ?? "", r.language ?? ""].join("|");
/** 2 before 10, "home" before "settings". */
export const inOrder = (names: string[]) => [...new Set(names)].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
