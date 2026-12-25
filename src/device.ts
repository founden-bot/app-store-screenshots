/** The device around a screenshot, drawn from its own proportions, so no picture of a phone is shipped or goes out of date. */
import type { Ctx } from "./text";
import type { Device } from "./stores";

export interface Shot { image: CanvasImageSource; width: number; height: number; device: Device }
export type Finish = "graphite" | "silver";
export interface Placed { /** Middle of the device and its outer width, before turning. */ cx: number; cy: number; w: number; angle?: number }
export interface Look { finish: Finish; frame: boolean; shadow: string; shadowSize?: number; /** Edge of a screen shown without a device. */ edge?: string; edgeWidth?: number }

/** What each device is around its screen, as shares of the screen's shorter side. */
const BODY: Record<Device, { bezel: number; metal: number; radius: number }> = {
  iphone: { bezel: 0.025, metal: 0.0105, radius: 0.137 }, android: { bezel: 0.022, metal: 0.0085, radius: 0.07 },
  "duo-outer": { bezel: 0.022, metal: 0.008, radius: 0.085 }, "duo-inner": { bezel: 0.024, metal: 0.006, radius: 0.06 },
  ipad: { bezel: 0.036, metal: 0.005, radius: 0.034 }, tablet: { bezel: 0.036, metal: 0.005, radius: 0.032 }, mac: { bezel: 0, metal: 0, radius: 0.018 },
};
const ISLAND = new Set(["1179x2556", "1206x2622", "1290x2796", "1320x2868", "1260x2736"]);

function bodyOf(shot: Shot) {
  const short = Math.min(shot.width, shot.height), long = Math.max(shot.width, shot.height);
  // An iPhone with a home button has square corners and no island; it gets a plain, narrow body.
  return shot.device === "iphone" && long / short < 1.9 ? { ...BODY.iphone, radius: 0.05 } : BODY[shot.device];
}

/** Outer height for an outer width. */
export function deviceHeight(shot: Shot, w: number, frame: boolean): number {
  if (!frame || shot.device === "mac") return (w * shot.height) / shot.width;
  const { bezel, metal } = bodyOf(shot), edge = 2 * (bezel + metal), short = Math.min(shot.width, shot.height);
  return (w * (shot.height + edge * short)) / (shot.width + edge * short);
}

function round(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.min(r, w / 2, h / 2), c = k * 0.42; // a corner a little fuller than a quarter circle, as real ones are
  ctx.beginPath();
  ctx.moveTo(x + k, y); ctx.lineTo(x + w - k, y); ctx.bezierCurveTo(x + w - c, y, x + w, y + c, x + w, y + k);
  ctx.lineTo(x + w, y + h - k); ctx.bezierCurveTo(x + w, y + h - c, x + w - c, y + h, x + w - k, y + h);
  ctx.lineTo(x + k, y + h); ctx.bezierCurveTo(x + c, y + h, x, y + h - c, x, y + h - k);
  ctx.lineTo(x, y + k); ctx.bezierCurveTo(x, y + c, x + c, y, x + k, y);
  ctx.closePath();
}
export const roundPath = round;

/** Draws an image, or a part of it, with round corners. Filled as a pattern and not clipped: Chrome leaves a clipped edge in steps on the canvas these files are made on. */
export function drawRounded(ctx: Ctx, image: CanvasImageSource, x: number, y: number, w: number, h: number, r: number, part?: { x: number; y: number; w: number; h: number }) {
  const { width, height } = image as { width: number; height: number }, from = part ?? { x: 0, y: 0, w: width, h: height };
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  round(ctx, x, y, w, h, r); ctx.fillStyle = ctx.createPattern(image, "no-repeat")!;
  ctx.translate(x, y); ctx.scale(w / from.w, h / from.h); ctx.translate(-from.x, -from.y); ctx.fill(); ctx.restore();
}

const METAL: Record<Finish, [string, string, string]> = { graphite: ["#17181b", "#8d9097", "#3a3c41"], silver: ["#8f949c", "#fdfdfe", "#c9cdd3"] };

/** Draws the device and hands back where its screen is (in the turned coordinates), for what lies over it. */
export function drawDevice(ctx: Ctx, shot: Shot, at: Placed, look: Look): { x: number; y: number; w: number; h: number } {
  const w = at.w, h = deviceHeight(shot, w, look.frame), landscape = shot.width > shot.height;
  const framed = look.frame && shot.device !== "mac", body = bodyOf(shot);
  const unit = framed ? (landscape ? h : w) / (1 + 2 * (body.bezel + body.metal)) : landscape ? h : w; // the screen's shorter side
  const metal = framed ? body.metal * unit : 0, bezel = framed ? body.bezel * unit : 0, edge = metal + bezel;
  const x = at.cx - w / 2, y = at.cy - h / 2, sx = x + edge, sy = y + edge, sw = w - 2 * edge, sh = h - 2 * edge;
  const screenRadius = (framed || shot.device === "mac" ? body.radius : Math.min(body.radius, 0.075)) * unit, outer = screenRadius + edge;
  if (at.angle) { ctx.translate(at.cx, at.cy); ctx.rotate((at.angle * Math.PI) / 180); ctx.translate(-at.cx, -at.cy); }

  if (framed && !landscape && (shot.device === "iphone" || shot.device === "android" || shot.device === "duo-outer")) {
    const [dark, , mid] = METAL[look.finish], out = 0.0055 * unit;
    ctx.fillStyle = look.finish === "graphite" ? dark : mid;
    const key = (side: -1 | 1, from: number, to: number) => { round(ctx, side < 0 ? x - out : x + w - out * 2, y + h * from, out * 3, h * (to - from), out); ctx.fill(); };
    if (shot.device === "android") { key(1, 0.17, 0.27); key(1, 0.3, 0.36); }
    else { key(-1, 0.155, 0.187); key(-1, 0.222, 0.285); key(-1, 0.3, 0.363); key(1, 0.24, 0.342); }
  }
  // The shadow: a wide soft one that lifts the device and a tight one that sets it down.
  const size = look.shadowSize ?? 1;
  for (const [blur, down] of [[0.17, 0.075], [0.035, 0.012]]) {
    ctx.save(); ctx.shadowColor = look.shadow; ctx.shadowBlur = blur * unit * size * scaleOf(ctx); ctx.shadowOffsetY = down * unit * size * scaleOf(ctx);
    ctx.fillStyle = framed ? "#0b0b0d" : "#ffffff"; round(ctx, x, y, w, h, outer); ctx.fill(); ctx.restore();
  }
  if (framed) {
    const [dark, light, mid] = METAL[look.finish], shine = ctx.createLinearGradient(x, y, x + w, y + h);
    for (const [stop, color] of [[0, light], [0.12, mid], [0.3, dark], [0.5, mid], [0.72, dark], [0.9, mid], [1, light]] as [number, string][]) shine.addColorStop(stop, color);
    ctx.fillStyle = shine; round(ctx, x, y, w, h, outer); ctx.fill();
    ctx.fillStyle = "#08080a"; round(ctx, x + metal, y + metal, w - 2 * metal, h - 2 * metal, outer - metal); ctx.fill();
  }
  drawRounded(ctx, shot.image, sx, sy, sw, sh, screenRadius);
  if (!framed && look.edge) { ctx.strokeStyle = look.edge; ctx.lineWidth = (look.edgeWidth ?? 0.003) * unit; const o = ctx.lineWidth / 2; round(ctx, sx - o, sy - o, sw + 2 * o, sh + 2 * o, screenRadius + o); ctx.stroke(); }

  if (framed && shot.device === "iphone" && ISLAND.has(`${Math.min(shot.width, shot.height)}x${Math.max(shot.width, shot.height)}`)) {
    const long = 0.286 * unit, thick = 0.083 * unit, off = 0.032 * unit;
    ctx.fillStyle = "#000";
    if (landscape) round(ctx, sx + off, sy + sh / 2 - long / 2, thick, long, thick / 2); else round(ctx, sx + sw / 2 - long / 2, sy + off, long, thick, thick / 2);
    ctx.fill();
  } else if (framed && shot.device === "android" && !landscape && shot.height / shot.width > 1.95) {
    ctx.fillStyle = "#050506"; ctx.beginPath(); ctx.arc(sx + sw / 2, sy + 0.046 * unit, 0.024 * unit, 0, Math.PI * 2); ctx.fill();
  }
  return { x: sx, y: sy, w: sw, h: sh };
}

/** Shadows are not scaled by the canvas transform; everything here is drawn in the picture's full size and may be scaled down for a preview. */
export function scaleOf(ctx: Ctx): number { const m = ctx.getTransform(); return Math.hypot(m.a, m.b); }
