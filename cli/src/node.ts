/** The engine's hands in Node: a canvas, the fonts from a folder of its own, and zlib. */
import { createCanvas, GlobalFonts, loadImage, type Image } from "@napi-rs/canvas";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { deflate as zlibDeflate } from "node:zlib";
import { deviceOf, drawFeature, drawPicture, encodePng, FEATURE, FONT_HOST, fontKit, mainColor, planFeature, planSet, setInput, type Ctx, type Host, type Job, type Project, type Raw, type Shot } from "../../src/index";

export interface RawFile extends Raw { path: string }

const cacheDir = () => {
  for (const dir of [process.env.STORE_PICTURES_CACHE, join(homedir(), ".cache", "app-store-screenshots"), join(tmpdir(), "app-store-screenshots")]) {
    if (!dir) continue;
    try { mkdirSync(dir, { recursive: true }); return dir; } catch { /* a locked home folder: the next one */ }
  }
  return tmpdir();
};

async function fontFile(path: string): Promise<ArrayBuffer> {
  const file = join(cacheDir(), path.replace(/\//g, "_"));
  if (!existsSync(file)) {
    let last: unknown;
    for (const wait of [0, 600, 2500]) {
      await new Promise((r) => setTimeout(r, wait));
      try {
        const res = await fetch(FONT_HOST + path, { signal: AbortSignal.timeout(30_000) });
        if (!res.ok) throw new Error(`${res.status}`);
        const part = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}`;
        writeFileSync(part, Buffer.from(await res.arrayBuffer())); renameSync(part, file);
        last = undefined; break;
      } catch (error) { last = error; }
    }
    if (last) throw new Error(`A font could not be fetched from cdn.jsdelivr.net (${last instanceof Error ? last.message : String(last)}). The first run needs the internet; after that the fonts are kept in ${cacheDir()}.`);
  }
  const b = readFileSync(file);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}

export const host: Host = {
  measure: createCanvas(8, 8).getContext("2d") as unknown as Ctx,
  fonts: fontKit({ get: fontFile, register: (name, bytes) => { GlobalFonts.register(Buffer.from(bytes), name); } }),
};

const images = new Map<string, Promise<Image>>();
export const imageAt = (path: string): Promise<Image> => { let p = images.get(path); if (!p) images.set(path, (p = loadImage(path))); return p; };
/** A process that stays open reads the files again each time: somebody may have taken a screenshot anew. */
export const forget = () => images.clear();
export async function shotAt(path: string): Promise<Shot> { const image = await imageAt(path); return { image: image as unknown as CanvasImageSource, width: image.width, height: image.height, device: deviceOf(image.width, image.height, path) }; }

/** The colour an app shows most, from its icon or its screens. */
export async function colorOf(paths: string[]): Promise<string | undefined> {
  const S = 96, canvas = createCanvas(S * Math.max(1, paths.length), S), ctx = canvas.getContext("2d");
  for (const [i, path] of paths.entries()) ctx.drawImage(await imageAt(path), i * S, 0, S, S);
  return mainColor(ctx.getImageData(0, 0, canvas.width, S).data);
}

const zip = promisify(zlibDeflate) as (b: Uint8Array, o: { level: number; memLevel: number }) => Promise<Buffer>;
const deflate = async (bytes: Uint8Array) => new Uint8Array(await zip(bytes, { level: 7, memLevel: 9 }));

/** Draws one job and hands each finished file over as it is ready. */
export async function drawJob(project: Project, job: Job<RawFile>, opts: { mark?: string; jpeg?: boolean; icon?: string }, done: (path: string, bytes: Uint8Array) => void): Promise<void> {
  const save = async (path: string, w: number, h: number, draw: (ctx: Ctx) => void) => {
    const canvas = createCanvas(w, h), ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, h);
    draw(ctx as unknown as Ctx);
    done(path, opts.jpeg ? new Uint8Array(await canvas.encode("jpeg", 92)) : await encodePng(ctx.getImageData(0, 0, w, h).data, w, h, deflate));
  };
  if (job.kind === "feature") {
    const shots = await Promise.all(job.raws.map(async (r) => ({ ...(await shotAt(r.path)), device: r.device === "iphone" ? ("android" as const) : r.device })));
    const icon = opts.icon ? await imageAt(opts.icon) : undefined;
    const plan = await planFeature(host, { style: project.style, color: project.color, background: project.background, frame: project.frame, language: job.language, words: job.words, shots, icon: icon ? { image: icon as unknown as CanvasImageSource, width: icon.width, height: icon.height } : undefined });
    return save(job.path, FEATURE.w, FEATURE.h, (ctx) => drawFeature(ctx, plan, opts.mark));
  }
  const loaded = new Map<string, Shot>();
  for (const f of job.files) loaded.set(f.raw.path, await shotAt(f.raw.path));
  const plan = await planSet(host, setInput(project, job, (raw) => ({ ...loaded.get(raw.path)!, device: raw.device })));
  for (const f of job.files) await save(f.path, plan.width, plan.height, (ctx) => drawPicture(ctx, plan, f.index, opts.mark));
}

/** Many pictures small on one sheet, to look at a set as a whole. */
export async function sheet(rows: { label: string; project: Project; job: Job<RawFile> }[], opts: { mark?: string; icon?: string; height?: number }): Promise<Buffer> {
  const tall = opts.height ?? 520, gap = 18, label = 34;
  const planned = await Promise.all(rows.map(async (row) => {
    if (row.job.kind === "feature") {
      const { job, project } = row, shots = await Promise.all(job.raws.map(async (r) => ({ ...(await shotAt(r.path)), device: r.device === "iphone" ? ("android" as const) : r.device }))), icon = opts.icon ? await imageAt(opts.icon) : undefined;
      const plan = await planFeature(host, { style: project.style, color: project.color, background: project.background, frame: project.frame, language: job.language, words: job.words, shots, icon: icon ? { image: icon as unknown as CanvasImageSource, width: icon.width, height: icon.height } : undefined });
      return { label: row.label, w: FEATURE.w, h: FEATURE.h, n: 1, draw: (ctx: Ctx) => drawFeature(ctx, plan, opts.mark) };
    }
    const job = row.job, loaded = new Map<string, Shot>();
    for (const f of job.files) loaded.set(f.raw.path, await shotAt(f.raw.path));
    const plan = await planSet(host, setInput(row.project, job, (raw) => ({ ...loaded.get(raw.path)!, device: raw.device })));
    return { label: row.label, w: plan.width, h: plan.height, n: job.files.length, draw: (ctx: Ctx, i: number) => drawPicture(ctx, plan, i, opts.mark) };
  }));
  const sized = planned.map((p) => ({ ...p, k: p.w > p.h ? Math.min((tall * 0.62) / p.h, 760 / p.w) : tall / p.h }));
  const width = Math.max(...sized.map((p) => gap + p.n * (p.w * p.k + gap))), height = sized.reduce((sum, p) => sum + label + p.h * p.k + gap, gap);
  const canvas = createCanvas(Math.ceil(width), Math.ceil(height)), ctx = canvas.getContext("2d");
  ctx.fillStyle = "#e9ebee"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const stack = await host.fonts(["inter"], sized.map((p) => p.label).join(" "));
  let y = gap;
  for (const p of sized) {
    ctx.fillStyle = "#30343a"; ctx.font = `600 17px ${stack}`; ctx.textBaseline = "alphabetic"; ctx.fillText(p.label, gap, y + 18); y += label;
    for (let i = 0, x = gap; i < p.n; i++, x += p.w * p.k + gap) { ctx.save(); ctx.translate(x, y); ctx.scale(p.k, p.k); p.draw(ctx as unknown as Ctx, i); ctx.restore(); }
    y += p.h * p.k + gap;
  }
  return canvas.encode("png");
}

export const fingerprint = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 16);

/** A sheet as an AI's eyes take it: at most 1600 pixels a side, as a JPEG. */
export async function smaller(path: string): Promise<Buffer> {
  const image = await loadImage(path), k = Math.min(1, 1600 / Math.max(image.width, image.height)), canvas = createCanvas(Math.round(image.width * k), Math.round(image.height * k)), ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high"; ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.encode("jpeg", 84);
}
