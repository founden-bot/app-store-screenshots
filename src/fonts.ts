/**
 * The typefaces, by voice and by script. All are open (OFL) and come from Fontsource, cut into small files; only the files
 * that hold a letter of the words being set are fetched (a Japanese set takes a few hundred kilobytes, never the whole font).
 */
import type { Script } from "./stores";

export type Voice = "plain" | "display" | "serif" | "round";

/** Fontsource package → version, pinned so a picture made today and one made next month are the same. */
const VERSIONS: Record<string, string> = {
  inter: "5.3.2", "bricolage-grotesque": "5.3.2", manrope: "5.3.2", fraunces: "5.3.2", "source-serif-4": "5.3.2", nunito: "5.3.1", rubik: "5.3.1",
  "noto-sans-jp": "5.3.2", "noto-sans-kr": "5.3.2", "noto-sans-sc": "5.3.2", "noto-sans-tc": "5.3.2", "noto-serif-jp": "5.3.2", "noto-serif-kr": "5.3.2", "noto-serif-sc": "5.3.2", "noto-serif-tc": "5.3.2",
  "noto-sans-arabic": "5.3.1", alexandria: "5.3.1", "noto-naskh-arabic": "5.3.1", "baloo-bhaijaan-2": "5.3.1", "noto-nastaliq-urdu": "5.3.1", "noto-sans-hebrew": "5.3.1", "frank-ruhl-libre": "5.3.1",
  "noto-sans-devanagari": "5.3.2", "noto-serif-devanagari": "5.3.1", "baloo-2": "5.3.1", "noto-sans-bengali": "5.3.1", "noto-serif-bengali": "5.3.1", "baloo-da-2": "5.3.1", "noto-sans-gujarati": "5.3.1", "noto-serif-gujarati": "5.3.1", "baloo-bhai-2": "5.3.1",
  "noto-sans-gurmukhi": "5.3.1", "noto-serif-gurmukhi": "5.3.1", "baloo-paaji-2": "5.3.1", "noto-sans-kannada": "5.3.1", "noto-serif-kannada": "5.3.1", "baloo-tamma-2": "5.3.1", "noto-sans-malayalam": "5.3.1", "noto-serif-malayalam": "5.3.1", "baloo-chettan-2": "5.3.1",
  "noto-sans-oriya": "5.3.1", "noto-serif-oriya": "5.3.1", "baloo-bhaina-2": "5.3.1", "noto-sans-tamil": "5.3.1", "noto-serif-tamil": "5.3.1", "baloo-thambi-2": "5.3.1", "noto-sans-telugu": "5.3.1", "noto-serif-telugu": "5.3.1", "baloo-tammudu-2": "5.3.1",
  "noto-sans-sinhala": "5.3.1", "noto-serif-sinhala": "5.3.1", "noto-sans-thai": "5.3.1", "noto-serif-thai": "5.3.1", anuphan: "5.3.1", "noto-sans-lao": "5.3.1", "noto-serif-lao": "5.3.1", "noto-sans-khmer": "5.3.1", "noto-serif-khmer": "5.3.1", "noto-sans-myanmar": "5.3.1",
  "noto-sans-georgian": "5.3.2", "noto-serif-georgian": "5.3.2", "noto-sans-armenian": "5.3.1", "noto-serif-armenian": "5.3.1", "noto-sans-ethiopic": "5.3.1", "noto-serif-ethiopic": "5.3.1",
};

/** plain, display, serif, round: a script without a cut of its own in a voice takes its plain one. */
const FACES: Record<Script, [string, string?, string?, string?]> = {
  Latn: ["inter", "bricolage-grotesque", "fraunces", "nunito"], Cyrl: ["inter", "manrope", "source-serif-4", "nunito"], Grek: ["inter", "manrope", "source-serif-4", "manrope"],
  Arab: ["noto-sans-arabic", "alexandria", "noto-naskh-arabic", "baloo-bhaijaan-2"], Urdu: ["noto-nastaliq-urdu"], Hebr: ["noto-sans-hebrew", "rubik", "frank-ruhl-libre", "rubik"],
  Deva: ["noto-sans-devanagari", undefined, "noto-serif-devanagari", "baloo-2"], Beng: ["noto-sans-bengali", undefined, "noto-serif-bengali", "baloo-da-2"], Gujr: ["noto-sans-gujarati", undefined, "noto-serif-gujarati", "baloo-bhai-2"],
  Guru: ["noto-sans-gurmukhi", undefined, "noto-serif-gurmukhi", "baloo-paaji-2"], Knda: ["noto-sans-kannada", undefined, "noto-serif-kannada", "baloo-tamma-2"], Mlym: ["noto-sans-malayalam", undefined, "noto-serif-malayalam", "baloo-chettan-2"],
  Orya: ["noto-sans-oriya", undefined, "noto-serif-oriya", "baloo-bhaina-2"], Taml: ["noto-sans-tamil", undefined, "noto-serif-tamil", "baloo-thambi-2"], Telu: ["noto-sans-telugu", undefined, "noto-serif-telugu", "baloo-tammudu-2"],
  Sinh: ["noto-sans-sinhala", undefined, "noto-serif-sinhala"], Thai: ["noto-sans-thai", "anuphan", "noto-serif-thai", "anuphan"], Laoo: ["noto-sans-lao", undefined, "noto-serif-lao"], Khmr: ["noto-sans-khmer", undefined, "noto-serif-khmer"], Mymr: ["noto-sans-myanmar"],
  Geor: ["noto-sans-georgian", undefined, "noto-serif-georgian"], Armn: ["noto-sans-armenian", undefined, "noto-serif-armenian"], Ethi: ["noto-sans-ethiopic", undefined, "noto-serif-ethiopic"],
  Jpan: ["noto-sans-jp", undefined, "noto-serif-jp"], Kore: ["noto-sans-kr", undefined, "noto-serif-kr"], Hans: ["noto-sans-sc", undefined, "noto-serif-sc"], Hant: ["noto-sans-tc", undefined, "noto-serif-tc"],
};
const VOICES: Voice[] = ["plain", "display", "serif", "round"];

/** The packages a caption needs, first choice first: the script's own face, then the Latin one for a name such as YouTube, then Inter for the odd sign. */
export function facesFor(voice: Voice, script: Script): string[] {
  const pick = (s: Script) => FACES[s][VOICES.indexOf(voice)] ?? FACES[s][0]!;
  return [...new Set([pick(script), pick("Latn"), "inter"])];
}

export type Subsets = Record<string, string>;
export const fontPath = (pkg: string) => `${pkg}@${VERSIONS[pkg]}`;
export const subsetFile = (pkg: string, subset: string) => `${fontPath(pkg)}/files/${pkg}-${subset.replace(/[[\]]/g, "")}-wght-normal.woff2`;

const parsed = new Map<string, [number, number][]>();
function rangesOf(range: string): [number, number][] {
  let found = parsed.get(range);
  if (!found) {
    found = range.split(",").map((part) => { const [a, b] = part.trim().replace(/^U\+/i, "").split("-"); return [Number.parseInt(a, 16), Number.parseInt(b ?? a, 16)] as [number, number]; });
    parsed.set(range, found);
  }
  return found;
}
/** Which of a face's files hold a letter of this text. */
export function subsetsIn(subsets: Subsets, text: string): string[] {
  const points = [...new Set([...text].map((c) => c.codePointAt(0)!))];
  return Object.keys(subsets).filter((name) => { const ranges = rangesOf(subsets[name]); return points.some((p) => ranges.some(([a, b]) => p >= a && p <= b)); });
}
