/** Judges finished files by the two stores' own rules, whoever made them. */
import { readImage } from "./png";
import { APPLE_SIZES, FEATURE, SLOTS, languageOf, type Store } from "./stores";

export interface Finding { level: "refused" | "advice"; path: string; what: string }
export interface Judged { path: string; store: Store; group: string; width: number; height: number; name: string }

const SIZE_NAMES: Record<keyof typeof APPLE_SIZES, string> = { iphone: "iPhone", "duo-outer": "iPhone Duo outer", "duo-inner": "iPhone Duo inner", ipad: "iPad", mac: "Mac" };
/** iPhone sizes Apple lists under one display size: a set is counted per display size. */
const DISPLAY: Record<string, string> = { "1260x2736": "6.9", "1290x2796": "6.9", "1320x2868": "6.9", "1284x2778": "6.5", "1242x2688": "6.5", "1179x2556": "6.3", "1206x2622": "6.3", "1170x2532": "6.1", "1125x2436": "6.1", "1080x2340": "6.1", "1242x2208": "5.5" };

/** Which store a file is for, from its folder; else from its size. */
export function storeOf(path: string, width: number, height: number): Store {
  if (/metadata\/android|google[ -_]?play|play[ -_]?store|phoneScreenshots|InchScreenshots|featureGraphic/i.test(path)) return "google-play";
  if (/fastlane\/screenshots|app[ -_]?store/i.test(path)) return "app-store";
  const size = [Math.min(width, height), Math.max(width, height)];
  return Object.values(APPLE_SIZES).some((sizes) => sizes.some(([a, b]) => a === size[0] && b === size[1])) ? "app-store" : "google-play";
}

export function checkFile(path: string, bytes: Uint8Array): { judged?: Judged; findings: Finding[] } {
  const facts = readImage(bytes), findings: Finding[] = [], no = (what: string) => findings.push({ level: "refused", path, what }), advise = (what: string) => findings.push({ level: "advice", path, what });
  if (facts.type === "other") { no("not a PNG or JPEG file"); return { findings }; }
  const { width, height } = facts, store = storeOf(path, width, height), short = Math.min(width, height), long = Math.max(width, height), folder = path.split("/").slice(0, -1).join("/");
  if (facts.alpha) no("has an alpha channel (transparency), which both stores refuse");
  let name = "", group = folder;
  if (store === "app-store") {
    const kind = (Object.keys(APPLE_SIZES) as (keyof typeof APPLE_SIZES)[]).find((k) => APPLE_SIZES[k].some(([a, b]) => a === short && b === long) && (k !== "mac" || width > height));
    if (!kind) no(`${width} x ${height} is no size the App Store takes`);
    else { const display = DISPLAY[`${short}x${long}`]; name = `${SIZE_NAMES[kind]}${display ? ` ${display}"` : ""}`; group = `${folder}|${name}`; }
  } else {
    if (/feature-?_?graphic/i.test(path)) {
      name = FEATURE.name; group = `${folder}|feature`;
      if (width !== FEATURE.w || height !== FEATURE.h) no(`the feature graphic is ${width} x ${height}, Google Play takes exactly ${FEATURE.w} x ${FEATURE.h}`);
      if (bytes.length > 15 * 1024 * 1024) no("over 15 MB");
    } else {
      name = SLOTS.find((s) => s.supply && path.includes(s.supply))?.name ?? "Google Play picture";
      if (short < 320 || long > 3840) no(`${width} x ${height}: each side must be between 320 and 3840 pixels`);
      if (long > short * 2.3) no(`${width} x ${height}: the long side may be at most 2.3 times the short one`);
      if (bytes.length > 8 * 1024 * 1024) no("over 8 MB");
      if (short < 1080 || Math.abs(long / short - 16 / 9) > 0.02) advise(`${width} x ${height}: Google recommends an app only with pictures of 9:16 at 1080 pixels or more`);
    }
  }
  return { judged: { path, store, group, width, height, name }, findings };
}

/** What only shows in a folder as a whole: too many, too few, a language the store does not have. */
export function checkGroups(files: Judged[]): Finding[] {
  const findings: Finding[] = [], groups = new Map<string, Judged[]>();
  for (const f of files) groups.set(f.group, [...(groups.get(f.group) ?? []), f]);
  for (const [, mine] of groups) {
    const { store, name, path } = mine[0], folder = path.split("/").slice(0, -1).join("/") || ".";
    if (/feature/i.test(name)) continue;
    if (store === "app-store" && mine.length > 10) findings.push({ level: "refused", path: folder, what: `${mine.length} ${name} pictures, the App Store takes at most 10` });
    if (store === "google-play") {
      if (mine.length > 8) findings.push({ level: "refused", path: folder, what: `${mine.length} pictures, Google Play takes at most 8 a device` });
      if (mine.length < 2) findings.push({ level: "refused", path: folder, what: "one picture only, Google Play asks for at least 2" });
      else if (mine.length < 4) findings.push({ level: "advice", path: folder, what: "fewer than 4 pictures: Google recommends an app only with 4 or more" });
    }
    const code = /fastlane\/screenshots\/([^/]+)/.exec(path)?.[1] ?? /metadata\/android\/([^/]+)/.exec(path)?.[1];
    if (code && code !== "default" && code !== "appleTV" && code !== "iMessage") { const l = languageOf(code); if (!(store === "app-store" ? l?.appStore === code : l?.play === code)) findings.push({ level: "refused", path: folder, what: `"${code}" is no language folder the store knows${l ? `, it is ${store === "app-store" ? l.appStore ?? "not on the App Store" : l.play ?? "not on Google Play"}` : ""}` }); }
  }
  return findings;
}
