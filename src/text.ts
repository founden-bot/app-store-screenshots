/**
 * Setting a caption the way a typesetter would, in any of the stores' languages: lines break where the language breaks, no line
 * is left with a lonely short word, the lines are close to equal, and one size holds for the whole set of a language.
 */
import { Parser } from "./budoux/parser";
import type { Language, Script } from "./stores";

/** The canvas calls this package uses, so the browser's canvas and Node's both fit. */
export type Ctx = CanvasRenderingContext2D;

/** Space between baselines, per script, for a headline: marks above and below the letters need their room. */
const LEADING: Partial<Record<Script, number>> = { Arab: 1.34, Urdu: 2.05, Deva: 1.34, Beng: 1.32, Gujr: 1.32, Guru: 1.32, Knda: 1.4, Mlym: 1.36, Orya: 1.36, Taml: 1.34, Telu: 1.44, Sinh: 1.36, Thai: 1.38, Laoo: 1.42, Khmr: 1.58, Mymr: 1.7, Jpan: 1.3, Hans: 1.28, Hant: 1.28, Kore: 1.26, Geor: 1.22, Armn: 1.18, Ethi: 1.3, Hebr: 1.16 };
/** How large a script reads beside Latin at the same size. */
const LOOK: Partial<Record<Script, number>> = { Jpan: 0.88, Hans: 0.92, Hant: 0.92, Kore: 0.92, Thai: 0.96, Mymr: 0.86, Khmr: 0.9, Mlym: 0.84, Taml: 0.84, Knda: 0.92, Telu: 0.94, Sinh: 0.9, Geor: 0.92, Armn: 0.95, Urdu: 0.92, Arab: 1.04, Hebr: 1.02 };
export const leadingOf = (language: Language, latin = 1.08) => (language.id === "vi" ? Math.max(1.22, latin) : (LEADING[language.script] ?? latin));
export const lookOf = (language: Language) => LOOK[language.script] ?? 1;
/** Letters that join or stand in a grid are never pulled closer together. */
export const tightens = (script: Script) => script === "Latn" || script === "Cyrl" || script === "Grek" || script === "Hebr" || script === "Armn" || script === "Geor";

/** `*word*` marks the words a style may colour. */
export function readCaption(raw: string): { text: string; strong: [number, number][] } {
  let text = "", open = -1;
  const strong: [number, number][] = [];
  const clean = raw.replace(/\r/g, "").replace(/[ \t]+/g, " ").trim(), stars = (clean.match(/\*/g) ?? []).length;
  for (const c of clean) {
    if (c === "*" && stars % 2 === 0) { if (open < 0) open = text.length; else { if (text.length > open) strong.push([open, text.length]); open = -1; } }
    else text += c;
  }
  return { text, strong };
}
export const plainCaption = (raw: string) => readCaption(raw).text.replace(/\u00ad/g, "").replace(/\n/g, " ");

interface Piece { text: string; at: number; space: boolean; soft?: boolean; must?: boolean }

const parsers: Partial<Record<Script, Parser>> = {};
const MODELS: Partial<Record<Script, () => Promise<unknown>>> = { Jpan: () => import("./budoux/ja.json"), Hans: () => import("./budoux/zh-hans.json"), Hant: () => import("./budoux/zh-hant.json"), Thai: () => import("./budoux/th.json") };
/** Loads what tells where words end in a script written without spaces; to be awaited before `setText`. */
export async function readyBreaks(script: Script): Promise<void> {
  const load = MODELS[script];
  if (load && !parsers[script]) parsers[script] = new Parser(((await load()) as { default: Record<string, Record<string, number>> }).default);
}
/** Never at the start of a line, never at the end of one. */
const NO_START = /^[\u3001\u3002\uff0c\uff01\uff1f\uff1a\uff1b\u300d\u300f\uff09\u3011\u30fc\u2026\u3063\u3083\u3085\u3087\u30c3\u30e3\u30e5\u30e7.,!?:;)\]%\u2019\u201d\u00bb\u2013\u2014-]/, NO_END = /[\u300c\u300e\uff08\u3010(\[\u2018\u201c\u00ab]$/;

function chunksOf(language: Language, text: string): string[] {
  const parser = parsers[language.script];
  if (parser) return parser.parse(text);
  if (language.script === "Laoo" || language.script === "Khmr" || language.script === "Mymr") return [...new Intl.Segmenter(language.id, { granularity: "word" }).segment(text)].map((s) => s.segment);
  return [text];
}

/** The pieces a line may be put together from: a break is allowed between two of them, nowhere else. */
export function piecesOf(language: Language, text: string): Piece[] {
  const pieces: Piece[] = [], unspaced = ["Jpan", "Hans", "Hant", "Thai", "Laoo", "Khmr", "Mymr"].includes(language.script);
  let at = 0;
  for (const paragraph of text.split("\n")) {
    if (pieces.length) pieces[pieces.length - 1].must = true;
    for (const word of paragraph.split(" ")) {
      const parts: Piece[] = [];
      let p = at;
      for (const chunk of unspaced && word ? chunksOf(language, word) : [word]) {
        // A soft hyphen shows only where the line breaks; a dash or a slash lets the line go on after it.
        for (const bit of chunk.split(/(?<=[\u00ad/\u2010-\u2014-])(?=\p{L}{3})/u)) {
          const soft = bit.endsWith("\u00ad");
          if (bit) parts.push({ text: soft ? bit.slice(0, -1) : bit, at: p, space: false, ...(soft ? { soft } : {}) });
          p += bit.length;
        }
      }
      for (const part of parts) {
        const before = pieces[pieces.length - 1];
        if (before && !before.space && !before.must && !before.soft && (NO_START.test(part.text) || NO_END.test(before.text))) before.text += part.text;
        else pieces.push(part);
      }
      at += word.length + 1;
      if (pieces.length) pieces[pieces.length - 1].space = true;
    }
  }
  if (pieces.length) pieces[pieces.length - 1].space = false;
  // Words that belong together stay together: a number and its unit, a one-letter word and the next (Polish, Czech, Russian and
  // others never leave "w", "z" or "и" at the end of a line), French signs that take a space before them.
  const glued: Piece[] = [];
  for (const piece of pieces) {
    const before = glued[glued.length - 1];
    const joins = before?.space && !before.must && !unspaced && (
      (/^[\d.,]+$/.test(before.text) && [...piece.text].length <= 4) || /^[?!:;%»]$/.test(piece.text) || before.text === "«"
      || (["pl", "cs", "sk", "sl", "hr", "ru", "uk", "be", "bg", "sr", "mk", "pt-BR", "pt-PT", "es", "es-419", "es-US", "it", "ca", "gl"].includes(language.id) && /^\p{L}$/u.test(before.text))
      || (language.script === "Arab" && before.text === "و"));
    if (joins) { before.text += `\u00a0${piece.text}`; before.space = piece.space; before.must = piece.must; before.soft = piece.soft; }
    else glued.push({ ...piece });
  }
  return glued;
}

export interface Line { text: string; at: number; width: number }

/** Breaks into at most `most` lines no wider than `width`, as even as they can be; null when it cannot be done. */
function breakLines(measure: (t: string) => number, pieces: Piece[], width: number, most: number, strong: [number, number][]): Line[] | null {
  const n = pieces.length;
  if (!n) return [];
  const make = (i: number, j: number): Line => {
    let text = "";
    for (let k = i; k < j; k++) text += pieces[k].text + (k < j - 1 && pieces[k].space ? " " : "") + (k === j - 1 && pieces[k].soft ? "-" : "");
    return { text, at: pieces[i].at, width: measure(text) };
  };
  const cache = new Map<number, Line>();
  const line = (i: number, j: number) => { const key = i * 1000 + j; let found = cache.get(key); if (!found) cache.set(key, (found = make(i, j))); return found; };
  const whole = pieces.reduce((sum, p) => sum + measure(p.text) + (p.space ? measure(" ") : 0), 0);
  for (let count = 1; count <= most; count++) {
    const ideal = Math.min(width, whole / count);
    // best[k][j]: the smallest unevenness of k lines that end before piece j.
    const best: number[][] = [Array(n + 1).fill(Infinity)], from: number[][] = [Array(n + 1).fill(-1)];
    best[0][0] = 0;
    for (let k = 1; k <= count; k++) {
      best.push(Array(n + 1).fill(Infinity)); from.push(Array(n + 1).fill(-1));
      for (let j = 1; j <= n; j++) for (let i = j - 1; i >= 0; i--) {
        if (best[k - 1][i] === Infinity) { if (pieces[i]?.must && i < j - 1) break; continue; }
        if (pieces.slice(i, j - 1).some((p) => p.must)) break;
        const l = line(i, j);
        if (l.width > width) { if (j - i > 1) break; continue; }
        const off = (l.width - ideal) / width, lonely = k === count && count > 1 && l.width < ideal * 0.45 ? 0.6 : 0, hyphen = pieces[j - 1].soft ? 0.5 : 0;
        // A line likes to end where the sentence takes a breath, and not on "the", "of" or "with".
        const end = pieces[j - 1].text, breath = k === count ? 0 : /[,:;.!?\u060c\u3001\u3002\uff0c]$/.test(end) ? -0.025 : strong.some(([from]) => from === pieces[j].at) ? -0.02 : pieces[j - 1].space && /^\p{Ll}{1,4}$/u.test(end) ? 0.012 : 0;
        const cost = best[k - 1][i] + off * off + lonely + hyphen + breath;
        if (cost < best[k][j]) { best[k][j] = cost; from[k][j] = i; }
      }
    }
    if (best[count][n] === Infinity) continue;
    const lines: Line[] = [];
    for (let k = count, j = n; k > 0; k--) { const i = from[k][j]; lines.unshift(line(i, j)); j = i; }
    return lines;
  }
  return null;
}

export interface Setting { size: number; leading: number; tracking: number; weight: number; stack: string; rtl: boolean }
export interface Block { lines: Line[]; strong: [number, number][]; setting: Setting; /** Ink above the first baseline and below the last. */ rise: number; fall: number; height: number; width: number }

export function useSetting(ctx: Ctx, s: Setting) {
  ctx.font = `${s.weight} ${s.size}px ${s.stack}`;
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${(s.tracking * s.size).toFixed(3)}px`;
  ctx.direction = s.rtl ? "rtl" : "ltr";
}

export interface FitBox { width: number; most: number; largest: number; smallest: number; height?: number }

/** Sets one text as large as the box lets it. */
export function setText(ctx: Ctx, language: Language, raw: string, base: Omit<Setting, "size">, box: FitBox): Block {
  const { text, strong } = readCaption(raw), pieces = piecesOf(language, text);
  let lines: Line[] | null = null, size = box.largest;
  for (; ; size *= 0.97) {
    if (size < box.smallest) size = box.smallest;
    useSetting(ctx, { ...base, size });
    lines = breakLines((t) => ctx.measureText(t).width, pieces, box.width, box.most, strong);
    if (lines && (!box.height || lines.length * size * base.leading <= box.height)) break;
    if (size <= box.smallest) {
      // The box is too small for these words at a size anyone can read: let it take the lines it needs, and go below the smallest size only for a word wider than the picture.
      lines ??= breakLines((t) => ctx.measureText(t).width, pieces, box.width, box.most + 2, strong);
      if (lines) break;
      box = { ...box, smallest: size * 0.9 };
      if (size < 6) { lines = [{ text, at: 0, width: ctx.measureText(text).width }]; break; }
    }
  }
  const setting = { ...base, size };
  useSetting(ctx, setting);
  const first = lines[0] ? ctx.measureText(lines[0].text) : null, last = lines.length ? ctx.measureText(lines[lines.length - 1].text) : null;
  const rise = first?.actualBoundingBoxAscent ?? 0, fall = Math.max(0, last?.actualBoundingBoxDescent ?? 0);
  return { lines, strong, setting, rise, fall, height: lines.length ? rise + fall + (lines.length - 1) * size * base.leading : 0, width: Math.max(0, ...lines.map((l) => l.width)) };
}

const STRONG_RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/, STRONG_LTR = /[A-Za-z\u00c0-\u024f\u0370-\u052f0-9]/;

/** Draws a block; `x` is its start, middle or end by `align`, `top` the ink top of its first line. */
export function drawBlock(ctx: Ctx, block: Block, x: number, top: number, align: "start" | "center", ink: string | CanvasGradient, strongInk?: string | CanvasGradient) {
  const { setting: s, lines } = block;
  ctx.save();
  useSetting(ctx, s);
  ctx.textBaseline = "alphabetic";
  lines.forEach((line, i) => {
    const baseline = top + block.rise + i * s.size * s.leading;
    const left = align === "center" ? x - line.width / 2 : s.rtl ? x - line.width : x;
    ctx.textAlign = s.rtl ? "right" : "left";
    const draw = (style: string | CanvasGradient) => { ctx.fillStyle = style; ctx.fillText(line.text, s.rtl ? left + line.width : left, baseline); };
    // Where the strong words stand. In a line that runs both ways that cannot be worked out from widths: it keeps one ink.
    const mixed = s.rtl ? STRONG_LTR.test(line.text) : STRONG_RTL.test(line.text), spots: [number, number][] = [];
    if (strongInk && !mixed) for (const [from, to] of block.strong) {
      const a = Math.max(0, from - line.at), b = Math.min(line.text.length, to - line.at);
      if (b <= a || a >= line.text.length) continue;
      const before = ctx.measureText(line.text.slice(0, a)).width, wide = ctx.measureText(line.text.slice(0, b).trimEnd()).width - before, slack = s.size * 0.03;
      const start = s.rtl ? left + line.width - before - wide : left + before;
      spots.push([start - slack - (a === 0 && !s.rtl ? s.size : 0) - (b >= line.text.length && s.rtl ? s.size : 0), start + wide + slack + (b >= line.text.length && !s.rtl ? s.size : 0) + (a === 0 && s.rtl ? s.size : 0)]);
    }
    if (!spots.length) return draw(ink);
    const y = baseline - s.size * 1.8, tall = s.size * 3, box = () => { for (const [l, r] of spots) ctx.rect(l, y, r - l, tall); };
    ctx.save(); ctx.beginPath(); ctx.rect(left - s.size, y, line.width + s.size * 2, tall); box(); ctx.clip("evenodd"); draw(ink); ctx.restore();
    ctx.save(); ctx.beginPath(); box(); ctx.clip(); draw(strongInk!); ctx.restore();
  });
  ctx.restore();
}
