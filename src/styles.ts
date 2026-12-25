/** The looks. A style is one colour turned into a set: its grounds, its inks, its typeface and the rhythm of its layouts. */
import { alpha, contrast, lch, parseHex, readable, rgbToLch, type Lch } from "./color";
import type { Finish } from "./device";
import type { Voice } from "./fonts";
import type { Ctx } from "./text";
import { scaleOf } from "./device";

export type Layout = "top" | "whole" | "bottom" | "tilt" | "tilt-back" | "pair" | "side";
export const LAYOUTS: Layout[] = ["top", "whole", "bottom", "tilt", "tilt-back", "pair", "side"];
export interface Theme {
  ink: string; soft: string; strong: string; finish: Finish; shadow: string; edge?: string; edgeWidth?: number; shadowSize?: number;
  /** Paints the ground of picture `i` of `n`; `phone` is where the device's middle will be. */
  ground(ctx: Ctx, W: number, H: number): void;
}
export interface Style {
  id: string; name: string; about: string; voice: Voice; weight: number; subWeight: number; tracking: number; leading: number;
  /** Headline size on a phone picture, as a share of its width. */
  size: number; align: "center" | "start"; layouts: Layout[]; frame: boolean;
  theme(color: string, i: number, n: number): Theme;
}

const linear = (ctx: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); for (const [at, c] of stops) g.addColorStop(at, c); return g; };
const fill = (ctx: Ctx, W: number, H: number, style: string | CanvasGradient) => { ctx.fillStyle = style; ctx.fillRect(0, 0, W, H); };
const glow = (ctx: Ctx, W: number, H: number, x: number, y: number, r: number, color: string, strength: number) => {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  // A bell curve, so no ring shows where the light ends.
  for (let s = 0; s <= 8; s++) { const t = s / 8; g.addColorStop(t, alpha(color, strength * (Math.exp(-4.5 * t * t) - Math.exp(-4.5)) / (1 - Math.exp(-4.5)))); }
  fill(ctx, W, H, g);
};
/** A brand of black, white or grey keeps its restraint: its pictures take no colour that is not there. */
const hueOf = (color: string): Lch & { grey: boolean } => { const c = rgbToLch(parseHex(color)); return { ...c, grey: c.c < 0.035 }; };
const chroma = (h: { grey: boolean }, c: number) => (h.grey ? Math.min(c, 0.006) : c);
/** Between orange and green a dark or middle tone turns to olive and mud; a neighbour hue that lands there moves to the nearer edge. */
const clean = (hue: number) => { const h = ((hue % 360) + 360) % 360; return h > 56 && h < 142 ? (h < 99 ? 54 : 145) : h; };

export const STYLES: Style[] = [
  {
    id: "clear", name: "Clear", about: "Light and calm, the words in dark ink, one of them in your color", voice: "plain", weight: 760, subWeight: 450, tracking: -0.036, leading: 1.06, size: 0.106, align: "center", frame: true,
    layouts: ["top", "top", "bottom", "top", "tilt", "bottom"],
    theme(color, i) {
      const h = hueOf(color), deeper = i % 3 === 1, top = lch(deeper ? 0.93 : 0.978, chroma(h, deeper ? 0.045 : 0.012), h.h), low = lch(deeper ? 0.86 : 0.925, chroma(h, deeper ? 0.085 : 0.04), h.h);
      return { ink: lch(0.2, chroma(h, 0.03), h.h), soft: lch(0.43, chroma(h, 0.035), h.h), strong: h.grey ? lch(0.2, 0, 0) : readable(h, top, 3.6), finish: "graphite", shadow: alpha(lch(0.25, chroma(h, 0.08), h.h), 0.34), edge: alpha(lch(0.25, 0.02, h.h), 0.1),
        ground: (ctx, W, H) => fill(ctx, W, H, linear(ctx, 0, 0, 0, H, [[0, top], [0.45, top], [1, low]])) };
    },
  },
  {
    id: "vivid", name: "Vivid", about: "Your color at full strength, big white words, turned devices", voice: "display", weight: 800, subWeight: 500, tracking: -0.03, leading: 1.0, size: 0.122, align: "center", frame: true,
    layouts: ["tilt", "top", "tilt-back", "bottom", "top"],
    theme(color, i) {
      const h = hueOf(color), kind = i % 3, dark = kind !== 1;
      const base = h.grey ? (kind === 0 ? lch(0.22, 0.004, h.h) : kind === 1 ? lch(0.93, 0.004, h.h) : lch(0.3, 0.004, h.h))
        : kind === 0 ? readableGround(h, 0.62) : kind === 1 ? lch(0.915, 0.055, h.h) : lch(0.33, Math.min(0.15, h.c), h.h);
      const lit = rgbToLch(parseHex(base)), disc = lch(Math.min(0.97, lit.l + (dark ? 0.085 : 0.05)), lit.c * (dark ? 0.95 : 0.6), h.h);
      return { ink: dark ? "#ffffff" : lch(0.24, chroma(h, 0.07), h.h), soft: dark ? alpha("#ffffff", 0.86) : lch(0.38, chroma(h, 0.06), h.h), strong: dark ? (h.grey ? "#ffffff" : lch(0.92, 0.12, (h.h + 60) % 360)) : readable(h, base, 4), finish: dark ? "graphite" : "graphite", shadow: alpha(lch(0.12, chroma(h, 0.06), h.h), 0.5), edge: alpha("#ffffff", 0.18),
        ground: (ctx, W, H) => { const u = Math.min(W, H); fill(ctx, W, H, base); ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(W * (i % 2 ? 0.12 : 0.88), H * 0.5, u * 0.7, 0, Math.PI * 2); ctx.fill(); } };
    },
  },
  {
    id: "night", name: "Night", about: "Near black, lit from behind the device by your color", voice: "plain", weight: 720, subWeight: 450, tracking: -0.036, leading: 1.06, size: 0.104, align: "center", frame: true,
    layouts: ["top", "top", "tilt", "top", "bottom"],
    theme(color, i) {
      const h = hueOf(color), light = h.grey ? "#aab0bb" : lch(0.6, Math.max(0.16, h.c), h.h), next = h.grey ? "#6f7682" : lch(0.52, Math.max(0.15, h.c * 0.9), (h.h + 38) % 360);
      return { ink: "#ffffff", soft: alpha("#ffffff", 0.7), strong: h.grey ? "#ffffff" : lch(0.82, 0.12, h.h), finish: "graphite", shadow: "rgba(0,0,0,0.6)", edge: alpha("#ffffff", 0.2),
        ground: (ctx, W, H) => { const u = Math.min(W, H); fill(ctx, W, H, linear(ctx, 0, 0, 0, H, [[0, lch(0.17, chroma(h, 0.03), h.h)], [1, lch(0.1, chroma(h, 0.02), h.h)]])); glow(ctx, W, H, W * (i % 2 ? 0.36 : 0.64), H * 0.34, u * 1.05, light, 0.8); glow(ctx, W, H, W * (i % 2 ? 1 : 0), H * 0.74, u * 0.9, next, 0.7); } };
    },
  },
  {
    id: "paper", name: "Paper", about: "A magazine page: serif words set to the side on warm paper", voice: "serif", weight: 600, subWeight: 420, tracking: -0.022, leading: 1.06, size: 0.114, align: "start", frame: true,
    layouts: ["side"],
    theme(color, i) {
      const h = hueOf(color), grounds = [lch(0.955, 0.016, 82), lch(0.915, chroma(h, 0.035), h.h), lch(0.935, 0.022, 70)], ground = grounds[i % 3], ink = lch(0.23, 0.02, 60);
      return { ink, soft: lch(0.42, 0.02, 60), strong: h.grey ? ink : readable({ ...h, l: Math.min(h.l, 0.55) }, ground, 4.5), finish: "graphite", shadow: alpha(lch(0.3, 0.05, 60), 0.3), shadowSize: 0.8, edge: alpha(ink, 0.14),
        ground: (ctx, W, H) => fill(ctx, W, H, ground) };
    },
  },
  {
    id: "pop", name: "Pop", about: "Round letters and a hill that rolls on from picture to picture", voice: "round", weight: 900, subWeight: 700, tracking: -0.022, leading: 1.04, size: 0.116, align: "center", frame: true,
    layouts: ["top", "tilt", "top", "tilt-back", "bottom"],
    theme(color, i) {
      const h = hueOf(color), hue = h.grey ? h.h : i % 5 ? clean(h.h + [0, 48, -62, 150, 95][i % 5]) : h.h, sky = lch(0.885, chroma(h, 0.085), hue), hill = lch(0.79, chroma(h, 0.13), hue), far = lch(0.845, chroma(h, 0.11), hue);
      return { ink: lch(0.27, chroma(h, 0.09), hue), soft: lch(0.36, chroma(h, 0.09), hue), strong: h.grey ? "#111111" : readable({ l: 0.52, c: 0.2, h: hue }, sky, 3.6), finish: "silver", shadow: alpha(lch(0.3, chroma(h, 0.12), hue), 0.36), edge: alpha("#ffffff", 0.7), edgeWidth: 0.014,
        ground: (ctx, W, H) => {
          fill(ctx, W, H, sky);
          const wave = (base: number, high: number, length: number, shift: number, style: string) => { ctx.fillStyle = style; ctx.beginPath(); ctx.moveTo(0, H); for (let s = 0; s <= 60; s++) { const x = (s / 60) * W, t = (x / W + i) * length + shift; ctx.lineTo(x, H * (base + high * Math.sin(t))); } ctx.lineTo(W, H); ctx.closePath(); ctx.fill(); };
          wave(0.58, 0.05, 2.1, 0.6, far); wave(0.72, 0.045, 2.9, 2.4, hill);
        } };
    },
  },
  {
    id: "flow", name: "Flow", about: "One soft color field runs through the whole set, screens without a device", voice: "plain", weight: 740, subWeight: 500, tracking: -0.036, leading: 1.06, size: 0.106, align: "center", frame: false,
    layouts: ["top", "top", "bottom", "top", "top", "bottom"],
    theme(color, i, n) {
      const h = hueOf(color), tone = (l: number, c: number, turn: number) => { const hue = turn ? clean(h.h + turn) : h.h; return lch(l, chroma(h, c) * (hue > 120 && hue < 172 ? 0.62 : 1), hue); };
      const base = tone(0.47, 0.19, 0), spots: [number, number, number, string, number][] = [];
      // Lights along the whole width of the set, so each picture's edge is the next one's beginning.
      const turns = [52, -44, 24, 70, -60, 10];
      for (let k = -1; k <= n * 1.3 + 1; k++) spots.push([k * 0.78 + 0.1, k % 2 ? 0.78 : 0.2, 0.95, tone(k % 3 === 0 ? 0.6 : 0.52, 0.2, turns[((k % 6) + 6) % 6]), 0.95]);
      return { ink: "#ffffff", soft: alpha("#ffffff", 0.88), strong: "#ffffff", finish: "silver", shadow: alpha(tone(0.16, 0.08, 0), 0.55), edge: alpha("#ffffff", 0.32), edgeWidth: 0.022,
        ground: (ctx, W, H) => { fill(ctx, W, H, base); for (const [x, y, r, c, s] of spots) if (x + r > i - 0.1 && x - r < i + 1.1) glow(ctx, W, H, (x - i) * W, y * H, r * Math.max(W, H * 0.62), c, s); } };
    },
  },
];
export const styleOf = (id: string | undefined) => STYLES.find((s) => s.id === id) ?? STYLES[0];

/** The look of picture `i` of `n`, on the look's own ground or on a flat one of the app's own, where the words take a color that reads on it. */
export function themeOf(style: Style, color: string, background: string | undefined, i: number, n: number): Theme {
  const theme = style.theme(color, i, n);
  if (!background) return theme;
  const h = hueOf(color), white = contrast("#ffffff", background) > contrast("#16181d", background), ink = white ? "#ffffff" : lch(0.2, chroma(h, 0.03), h.h);
  return { ...theme, ink, soft: alpha(ink, white ? 0.8 : 0.72), strong: h.grey ? ink : readable(h, background, 4.5), shadow: alpha(lch(white ? 0.08 : 0.25, chroma(h, 0.05), h.h), white ? 0.5 : 0.32), edge: alpha(ink, white ? 0.22 : 0.12), ground: (ctx, W, H) => fill(ctx, W, H, background) };
}

/** The brand colour itself where white words can be read on it, else the nearest darker one. */
function readableGround(h: Lch, most: number): string { for (let l = Math.min(h.l, most); l > 0.2; l -= 0.015) { const hex = lch(l, Math.max(h.c, 0.1), h.h); if (contrast("#ffffff", hex) >= 4) return hex; } return lch(0.35, h.c, h.h); }

/** The mark on a picture that is not paid for yet: across the whole picture, light enough to judge the design through. */
export function drawMark(ctx: Ctx, W: number, H: number, words: string) {
  const u = Math.min(W, H), size = u * 0.05;
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.rotate(-Math.PI / 7);
  ctx.font = `600 ${size}px Inter, "Helvetica Neue", Arial, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.direction = "ltr";
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  const wide = ctx.measureText(words).width + size * 2.4, reach = Math.hypot(W, H) / 2;
  ctx.lineWidth = Math.max(0.5 / scaleOf(ctx), size * 0.05);
  for (let y = -reach, row = 0; y < reach; y += size * 5.2, row++) for (let x = -reach + (row % 2 ? wide / 2 : 0); x < reach + wide; x += wide) { ctx.fillStyle = "rgba(255,255,255,0.32)"; ctx.fillText(words, x, y); ctx.strokeStyle = "rgba(0,0,0,0.13)"; ctx.strokeText(words, x, y); }
  ctx.restore();
}
