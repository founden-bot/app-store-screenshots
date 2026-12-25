/**
 * One language of one size, planned as a whole and then drawn picture by picture.
 *
 * Planned as a whole: the headline has one size through the set and every device stands at the same height, because that is
 * what makes ten pictures one set. The longest caption decides, so German and Tamil fit without anybody moving a box.
 */
import { deviceHeight, drawDevice, roundPath, scaleOf, type Placed, type Shot } from "./device";
import { facesFor } from "./fonts";
import { FEATURE, type Language } from "./stores";
import { drawMark, styleOf, themeOf, type Layout, type Style, type Theme } from "./styles";
import { drawBlock, leadingOf, lookOf, readCaption, readyBreaks, setText, tightens, type Block, type Ctx } from "./text";

export interface Focus { x: number; y: number; w: number; h: number }
export interface Picture { shot: Shot; caption: string; sub?: string; layout?: Layout; /** A part of the screen lifted out of it, in shares of the screenshot. */ focus?: Focus }
export interface SetInput { style: string; color: string; /** A flat ground in place of the look's own. */ background?: string; frame?: boolean; language: Language; pictures: Picture[]; width: number; height: number }

/** What draws: the browser or Node. */
export interface Host {
  /** A canvas context to measure with. */
  measure: Ctx;
  /** Makes these faces ready for this text and answers with the CSS font stack that names them. */
  fonts(faces: string[], text: string): Promise<string>;
}

interface Planned { picture: Picture; layout: Layout; head: Block; sub: Block | null; theme: Theme }
export interface SetPlan { style: Style; frame: boolean; width: number; height: number; language: Language; pictures: Planned[]; /** Height of the tallest words in the set. */ words: number; gap: number }

const isWide = (W: number, H: number) => W > H;
/** In a wide picture the words stand beside the device when the screen is upright, or when the style sets them to the side. */
const beside = (layout: Layout, shot: Shot) => layout === "side" || shot.height > shot.width;

/** Room for the words and their largest size, by the picture's shape. */
function wordsBox(style: Style, W: number, H: number, layout: Layout, shot: Shot) {
  const ratio = H / W;
  if (isWide(W, H)) {
    if (beside(layout, shot)) return { head: { width: W * 0.32, most: 4, largest: W * style.size * 0.42, smallest: W * 0.017, height: H * 0.6 }, sub: { width: W * 0.32, most: 4, largest: W * 0.018, smallest: W * 0.0115 } };
    // A phone lying down: one line above it leaves the whole phone in the picture.
    if (W / H > 1.75) return { head: { width: W * 0.84, most: 1, largest: W * style.size * 0.4, smallest: W * 0.021, height: H * 0.2 }, sub: { width: W * 0.7, most: 1, largest: W * 0.018, smallest: W * 0.0115 } };
    return { head: { width: W * 0.8, most: 2, largest: W * style.size * 0.45, smallest: W * 0.021, height: H * 0.2 }, sub: { width: W * 0.68, most: 2, largest: W * 0.0195, smallest: W * 0.013 } };
  }
  const tall = ratio > 1.6, narrow = layout === "side" ? 0.84 : 0.86;
  return tall
    ? { head: { width: W * narrow, most: 3, largest: W * style.size, smallest: W * 0.052, height: H * 0.2 }, sub: { width: W * 0.78, most: 2, largest: W * 0.044, smallest: W * 0.03 } }
    : { head: { width: W * narrow, most: 2, largest: W * style.size * 0.72, smallest: W * 0.036, height: H * 0.17 }, sub: { width: W * 0.72, most: 2, largest: W * 0.031, smallest: W * 0.021 } };
}

export async function planSet(host: Host, input: SetInput): Promise<SetPlan> {
  const { language, width: W, height: H } = input, style = styleOf(input.style), ctx = host.measure;
  const texts = input.pictures.flatMap((p) => [p.caption, p.sub ?? ""]).join(" ") + " -";
  const [stack] = await Promise.all([host.fonts(facesFor(style.voice, language.script), texts), readyBreaks(language.script)]);
  const look = lookOf(language), leading = leadingOf(language, style.leading), tracking = tightens(language.script) ? style.tracking : 0;
  const base = { leading, tracking, weight: style.weight, stack, rtl: Boolean(language.rtl) }, subBase = { ...base, leading: Math.max(1.3, leadingOf(language, 1.3) * 1.04), tracking: tracking * 0.3, weight: style.subWeight };
  const layouts = input.pictures.map((p, i) => p.layout ?? style.layouts[i % style.layouts.length]);

  const fit = (i: number, largest: number) => { const { head } = wordsBox(style, W, H, layouts[i], input.pictures[i].shot); return setText(ctx, language, input.pictures[i].caption, base, { ...head, largest: Math.min(largest, head.largest * look) }); };
  // One size for the set: what every caption fits at. A caption far longer than the others is set smaller alone, so it does not
  // shrink the rest. Below that, the size at which most captions stand in two full lines: those read better than three short ones.
  const alone = input.pictures.map((_, i) => fit(i, Infinity)), sorted = alone.filter((_, i) => input.pictures[i].caption.trim()).map((b) => b.setting.size).sort((a, b) => a - b);
  const most = sorted.length ? (sorted[0] >= (sorted[1] ?? sorted[0]) * 0.82 ? sorted[0] : sorted[1]) : 0;
  let heads = alone, least = Infinity;
  for (let size = most; size && size >= most * 0.82; size *= 0.97) {
    const tried = input.pictures.map((_, i) => fit(i, size)), tall = tried.filter((b, i) => b.lines.length > 2 && !input.pictures[i].caption.includes("\n")).length / tried.length, cost = 0.8 * tall + 2 * (1 - size / most);
    if (cost < least - 1e-6) { least = cost; heads = tried; }
    if (!tall) break;
  }
  const subs = input.pictures.map((p, i) => (p.sub?.trim() ? setText(ctx, language, p.sub, subBase, { ...wordsBox(style, W, H, layouts[i], input.pictures[i].shot).sub }) : null));
  const subSize = Math.min(...subs.filter((b): b is Block => Boolean(b)).map((b) => b.setting.size));
  const evenSubs = subs.map((block, i) => (block && block.setting.size > subSize ? setText(ctx, language, input.pictures[i].sub!, subBase, { ...wordsBox(style, W, H, layouts[i], input.pictures[i].shot).sub, largest: subSize }) : block));
  const gap = (isWide(W, H) ? W * 0.014 : W * (H / W > 1.6 ? 0.048 : 0.032)) * (leading > 1.3 ? 1.15 : 1);
  const n = input.pictures.length;
  const pictures = input.pictures.map((picture, i) => ({ picture, layout: layouts[i], head: heads[i], sub: evenSubs[i], theme: themeOf(style, input.color, input.background, i, n) }));
  return { style, frame: input.frame ?? style.frame, width: W, height: H, language, pictures, gap, words: Math.max(0, ...pictures.map((p) => heightOf(p.head, p.sub, gap))) };
}
const heightOf = (head: Block, sub: Block | null, gap: number) => head.height + (sub ? (head.lines.length ? gap : 0) + sub.height : 0);

interface Arranged { devices: { at: Placed; shot: Shot }[]; textX: number; textTop: number; align: "start" | "center" }

function arrange(plan: SetPlan, i: number): Arranged {
  const { width: W, height: H, pictures, frame, words, style } = plan, { picture, layout, head, sub } = pictures[i], { shot } = picture;
  const rtl = plan.language.rtl, mine = heightOf(head, sub, plan.gap), ratio = H / W, tallOf = (w: number, s = shot) => deviceHeight(s, w, frame);

  if (isWide(W, H)) {
    if (beside(layout, shot)) {
      // Words on the side the reader starts from, the device running off the other.
      const w = Math.max(W * 0.6, ((H * 0.98) / tallOf(1000)) * 1000 > W * 0.7 ? W * 0.6 : Math.min(W * 0.62, ((H * 0.86) / tallOf(1000)) * 1000)), upright = shot.height > shot.width;
      const width = upright ? ((H * 1.12) / tallOf(1000)) * 1000 : w, cx = upright ? W * 0.74 : W * 0.45 + width / 2;
      return { devices: [{ shot, at: { cx: rtl ? W - cx : cx, cy: upright ? H * 0.12 + tallOf(width) / 2 : H / 2, w: width } }], textX: rtl ? W * 0.93 : W * 0.07, textTop: (H - mine) / 2, align: "start" };
    }
    const top = H * 0.075, under = top + words + H * 0.07;
    if (W / H > 1.75 && shot.device !== "mac") { const whole = ((H * 0.93 - under) / tallOf(1000)) * 1000; if (whole > W * 0.5) return { devices: [{ shot, at: { cx: W / 2, cy: under + tallOf(whole) / 2, w: whole } }], textX: W / 2, textTop: top + (words - mine) / 2, align: "center" }; }
    if (layout === "whole") { const whole = Math.min(W * 0.76, ((H * 0.945 - under) / tallOf(1000)) * 1000); return { devices: [{ shot, at: { cx: W / 2, cy: under + tallOf(whole) / 2, w: whole } }], textX: W / 2, textTop: top + (words - mine) / 2, align: "center" }; }
    let w = W * 0.76;
    if (under + tallOf(w) < H + W * 0.02) w = Math.min(W * 0.88, ((H + W * 0.03 - under) / tallOf(1000)) * 1000);
    return { devices: [{ shot, at: { cx: W / 2, cy: under + tallOf(w) / 2, w } }], textX: W / 2, textTop: top + (words - mine) / 2, align: "center" };
  }

  const margin = W * (ratio > 1.6 ? 0.078 + Math.max(0, ratio - 1.78) * 0.09 : 0.06), space = W * (ratio > 1.6 ? 0.075 : 0.055);
  const start = layout === "side" || style.align === "start", textX = start ? (rtl ? W * 0.92 : W * 0.08) : W / 2, align = start ? ("start" as const) : ("center" as const);
  // The device runs off the picture clearly or stands in it clearly, never just touches the edge.
  const widthFor = (room: number, want: number, most: number, s = shot) => {
    const over = tallOf(want, s) - room;
    if (over > W * 0.09) return want;
    const grown = ((room + W * 0.12) / tallOf(1000, s)) * 1000;
    return grown <= most ? grown : Math.min(want, ((room - W * 0.07) / tallOf(1000, s)) * 1000);
  };
  if (layout === "bottom") {
    const textTop = H - margin - words, foot = textTop - space, w = widthFor(foot, W * 0.8, W * 0.9), tall = tallOf(w);
    return { devices: [{ shot, at: { cx: W / 2, cy: tall > foot ? foot - tall / 2 : foot / 2 + W * 0.01, w } }], textX, textTop: textTop + (words - mine) / 2, align };
  }
  const under = margin + words + space, room = H - under, textTop = margin + (align === "center" ? (words - mine) / 2 : 0);
  if (layout === "whole") {
    // The whole screen, down to its last line: a map's credit, a price, a tab bar.
    const w = Math.min(W * 0.8, ((room - margin * 0.75) / tallOf(1000)) * 1000);
    return { devices: [{ shot, at: { cx: W / 2, cy: under + (room - margin * 0.75) / 2, w } }], textX, textTop, align };
  }
  if (layout === "side") {
    // The device stands under the words' own margin, whole from side to side: a page, not a poster.
    const w = W * 0.84, tall = tallOf(w);
    return { devices: [{ shot, at: { cx: W / 2, cy: tall > room - W * 0.02 ? under + tall / 2 : under + (room - margin * 0.6) / 2, w } }], textX, textTop: margin, align };
  }
  if (layout === "tilt" || layout === "tilt-back") {
    const side = layout === "tilt" ? 1 : -1, w = Math.max(widthFor(room, W * 0.86, W * 0.94), W * 0.82), tall = tallOf(w);
    return { devices: [{ shot, at: { cx: W * (0.5 + 0.045 * side), cy: under + W * 0.05 + tall / 2, w, angle: -6.5 * side } }], textX, textTop, align };
  }
  if (layout === "pair") {
    const other = pictures[(i + 1) % pictures.length].picture.shot, w = W * 0.7, back = W * 0.62;
    return { devices: [{ shot: other, at: { cx: W * 0.74, cy: under + W * 0.13 + tallOf(back, other) / 2, w: back, angle: 7 } }, { shot, at: { cx: W * 0.37, cy: under + W * 0.05 + tallOf(w) / 2, w, angle: -5 } }], textX, textTop, align };
  }
  const w = widthFor(room, W * 0.8, W * 0.9), tall = tallOf(w);
  return { devices: [{ shot, at: { cx: W / 2, cy: tall > room ? under + tall / 2 : under + (H - under) / 2 - W * 0.01, w } }], textX, textTop, align };
}

/** Draws picture `i`; the canvas may be scaled for a preview, the coordinates here are always the picture's own. */
export function drawPicture(ctx: Ctx, plan: SetPlan, i: number, mark?: string) {
  const { width: W, height: H, frame } = plan, { theme, head, sub, picture } = plan.pictures[i], a = arrange(plan, i);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  theme.ground(ctx, W, H);
  a.devices.forEach(({ shot, at }, k) => {
    ctx.save();
    const screen = drawDevice(ctx, shot, at, { finish: theme.finish, frame, shadow: theme.shadow, shadowSize: theme.shadowSize, edge: theme.edge, edgeWidth: theme.edgeWidth });
    if (picture.focus && k === a.devices.length - 1) lift(ctx, shot, picture.focus, screen, theme, W);
    ctx.restore();
  });
  drawBlock(ctx, head, a.textX, a.textTop, a.align, theme.ink, theme.strong);
  if (sub) drawBlock(ctx, sub, a.textX, a.textTop + (head.lines.length ? head.height + plan.gap : 0), a.align, theme.soft, theme.strong);
  if (mark) drawMark(ctx, W, H, mark);
  ctx.restore();
}

/** Lifts a part of the screen out of it: larger, with a shadow of its own, reaching past the device's edge. */
function lift(ctx: Ctx, shot: Shot, f: Focus, screen: { x: number; y: number; w: number; h: number }, theme: Theme, W: number) {
  const w0 = f.w * screen.w, h0 = f.h * screen.h, grow = Math.min(1.28, Math.max(1.06, (W * 0.93) / w0)), w = w0 * grow, h = h0 * grow;
  const cx = Math.min(W * 0.965 - w / 2, Math.max(W * 0.035 + w / 2, screen.x + (f.x + f.w / 2) * screen.w)), cy = screen.y + (f.y + f.h / 2) * screen.h, x = cx - w / 2, y = cy - h / 2, r = Math.min(w, h) * 0.16;
  ctx.save(); ctx.shadowColor = theme.shadow; ctx.shadowBlur = W * 0.075 * scaleOf(ctx); ctx.shadowOffsetY = W * 0.025 * scaleOf(ctx); ctx.fillStyle = "#fff"; roundPath(ctx, x, y, w, h, Math.min(r, W * 0.035)); ctx.fill(); ctx.restore();
  ctx.save(); roundPath(ctx, x, y, w, h, Math.min(r, W * 0.035)); ctx.clip(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  const { width: iw, height: ih } = shot.image as { width: number; height: number }; // a preview draws from a smaller copy of the screenshot
  ctx.drawImage(shot.image, f.x * iw, f.y * ih, f.w * iw, f.h * ih, x, y, w, h); ctx.restore();
}

export interface FeatureInput { style: string; color: string; background?: string; frame?: boolean; language: Language; words: string; shots: Shot[]; icon?: { image: CanvasImageSource; width: number; height: number } }
export interface FeaturePlan { input: FeatureInput; style: Style; head: Block; theme: Theme }

/** Google Play's 1024 by 500: the words and two screens, all that matters kept away from the edges Google may cut. */
export async function planFeature(host: Host, input: FeatureInput): Promise<FeaturePlan> {
  const style = styleOf(input.style), { language } = input, [stack] = await Promise.all([host.fonts(facesFor(style.voice, language.script), `${input.words} -`), readyBreaks(language.script)]);
  const head = setText(host.measure, language, input.words, { leading: leadingOf(language, 1.06), tracking: tightens(language.script) ? style.tracking : 0, weight: style.weight, stack, rtl: Boolean(language.rtl) }, { width: 430, most: input.icon ? 3 : 4, largest: 66 * lookOf(language), smallest: 26, height: input.icon ? 230 : 330 });
  return { input, style, head, theme: themeOf(style, input.color, input.background, 0, 1) };
}

export function drawFeature(ctx: Ctx, { input, style, head, theme }: FeaturePlan, mark?: string) {
  const { w: W, h: H } = FEATURE, rtl = Boolean(input.language.rtl), frame = input.frame ?? style.frame, flip = (x: number) => (rtl ? W - x : x);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  theme.ground(ctx, W, H);
  const look = { finish: theme.finish, frame, shadow: theme.shadow, shadowSize: theme.shadowSize, edge: theme.edge, edgeWidth: theme.edgeWidth }, [first, second] = input.shots;
  const place = (shot: Shot, cx: number, top: number, w: number, angle: number) => { ctx.save(); drawDevice(ctx, shot, { cx: flip(cx), cy: top + deviceHeight(shot, w, frame) / 2, w, angle: rtl ? -angle : angle }, look); ctx.restore(); };
  const lying = first && first.width > first.height;
  if (lying) place(first, 830, 110, 520, -3);
  else if (first) { if (second && second.height > second.width) place(second, 872, 96, 205, 7); place(first, 690, 54, 226, -5); }
  const icon = 84, tall = head.height + (input.icon ? icon + 26 : 0), top = (H - tall) / 2, x = flip(72);
  if (input.icon) { ctx.save(); roundPath(ctx, rtl ? x - icon : x, top, icon, icon, icon * 0.24); ctx.clip(); ctx.imageSmoothingQuality = "high"; ctx.drawImage(input.icon.image, rtl ? x - icon : x, top, icon, icon); ctx.restore(); }
  drawBlock(ctx, head, x, top + (input.icon ? icon + 26 : 0), "start", theme.ink, theme.strong);
  if (mark) drawMark(ctx, W, H, mark);
  ctx.restore();
}
/** The words a feature graphic falls back on: the first picture's own. */
export const featureWords = (caption: string) => readCaption(caption).text;
