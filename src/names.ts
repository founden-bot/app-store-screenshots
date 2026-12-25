/** What a raw screenshot is, from where it lies and how large it is: which screen, which language, which device. */
import type { Raw } from "./project";
import { deviceOf, languageOf } from "./stores";

export interface Found { path: string; width: number; height: number }
const DEVICE_WORD = /^(iphone|ios|ipad|ipados|android|pixel|galaxy|tablet|phone|mac|macos|desktop|duo|inner|outer|screenshot|simulator|screen|shot)$/i;
const SKIP_FOLDER = /^(screenshots?|screens?|images?|raw|raws|store|app-?store|google-?play|play|fastlane|metadata|assets|phonescreenshots|seveninchscreenshots|teninchscreenshots)$/i;

export function readNames<F extends Found>(files: F[]): (F & Raw)[] {
  const parts = files.map((f) => {
    const all = f.path.split(/[\\/]/), file = all.pop()!.replace(/\.[a-z0-9]+$/i, "");
    const folder = all.filter((p) => p && !SKIP_FOLDER.test(p)), named = folder.map((p) => languageOf(p)).filter(Boolean).pop();
    return { f, file, named, tokens: file.split(/[-_. ]+/).filter(Boolean) };
  });
  // "de_home.png", "home-de.png": a language in a file's name counts only when every file has one in that place, so that
  // "no-ads.png" and "it-works.png" are not Norwegian and Italian.
  const at = (from: "first" | "last") => parts.length > 1 && parts.every((p) => p.tokens.length > 1 && languageOf(p.tokens[from === "first" ? 0 : p.tokens.length - 1]));
  const first = at("first"), last = !first && at("last");
  return parts.map(({ f, file, named, tokens }) => {
    let rest = tokens, language = named;
    if (first) { language ??= languageOf(tokens[0]); rest = tokens.slice(1); }
    if (last) { language ??= languageOf(tokens[tokens.length - 1]); rest = tokens.slice(0, -1); }
    const kept = rest.filter((t) => !DEVICE_WORD.test(t));
    return { ...f, screen: (kept.length ? kept : rest).join("-") || file, ...(language ? { language: language.id } : {}), device: deviceOf(f.width, f.height, f.path) };
  });
}
/** 2 before 10, "home" before "settings". */
export const inOrder = (names: string[]) => [...new Set(names)].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
