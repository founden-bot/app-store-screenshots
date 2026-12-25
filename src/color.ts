/** Colours in OKLCH, so "a little lighter" looks a little lighter for every hue a brand can have. */
export type Rgb = [number, number, number];
export type Lch = { l: number; c: number; h: number };

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v));

export function parseHex(hex: string): Rgb {
  const full = hex.replace("#", "").replace(/^(.)(.)(.)$/, "$1$1$2$2$3$3");
  const n = Number.parseInt(full.slice(0, 6), 16);
  return Number.isNaN(n) ? [0, 117, 222] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const toHex = (rgb: Rgb) => `#${rgb.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("")}`;

export function rgbToLch([r, g, b]: Rgb): Lch {
  const [lr, lg, lb] = [r, g, b].map((v) => toLinear(v / 255));
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
}

function lchToLinear({ l, c, h }: Lch): Rgb {
  const a = c * Math.cos((h * Math.PI) / 180), b = c * Math.sin((h * Math.PI) / 180);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3, M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3, S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S];
}

/** The nearest colour a screen can show: chroma gives way, lightness and hue stay. */
export function lch(l: number, c: number, h: number): string {
  let low = 0, high = c;
  const fits = (v: number) => lchToLinear({ l, c: v, h }).every((x) => x > -0.0005 && x < 1.0005);
  if (!fits(c)) for (let i = 0; i < 14; i++) { const mid = (low + high) / 2; if (fits(mid)) low = mid; else high = mid; }
  else low = c;
  return toHex(lchToLinear({ l, c: low, h }).map((v) => toGamma(clamp(v)) * 255) as Rgb);
}

export const alpha = (hex: string, a: number) => { const [r, g, b] = parseHex(hex); return `rgba(${r},${g},${b},${a})`; };
const luminance = (hex: string) => { const [r, g, b] = parseHex(hex).map((v) => toLinear(v / 255)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** The same hue, moved lighter or darker until words in it can be read on `on`. */
export function readable(hue: Lch, on: string, atLeast = 4.5): string {
  const lighter = luminance(on) < 0.18;
  for (let l = hue.l; l >= 0 && l <= 1; l += lighter ? 0.02 : -0.02) { const hex = lch(l, hue.c, hue.h); if (contrast(hex, on) >= atLeast) return hex; }
  return lighter ? "#ffffff" : "#111111";
}

/** The colour a picture is about: the strongest hue by area times saturation. `pixels` is RGBA. */
export function mainColor(pixels: Uint8ClampedArray | Uint8Array): string | null {
  const bins = new Map<number, { w: number; r: number; g: number; b: number }>();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 200) continue;
    const rgb: Rgb = [pixels[i], pixels[i + 1], pixels[i + 2]], { l, c, h } = rgbToLch(rgb);
    if (c < 0.05 || l < 0.2 || l > 0.93) continue;
    const key = Math.round(h / 15) % 24, w = c * c, bin = bins.get(key) ?? { w: 0, r: 0, g: 0, b: 0 };
    bin.w += w; bin.r += rgb[0] * w; bin.g += rgb[1] * w; bin.b += rgb[2] * w; bins.set(key, bin);
  }
  const best = [...bins.values()].sort((a, b) => b.w - a.w)[0];
  return best && best.w > (pixels.length / 4) * 0.00002 ? toHex([best.r / best.w, best.g / best.w, best.b / best.w]) : null;
}
