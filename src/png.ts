/**
 * Pictures as files. Both stores refuse a PNG with an alpha channel ("Images can't include alpha channels or transparencies"),
 * and a browser's own `toBlob` writes one with it, so the PNG is written here: 24-bit, three channels, nothing else in it.
 */
export type Deflate = (parts: Uint8Array) => Promise<Uint8Array>;

const TABLE = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export function crc32(bytes: Uint8Array, from = 0xffffffff): number { let c = from; for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8); return c; }

/** RGBA pixels to the filtered rows a PNG compresses: per row the filter that leaves the smallest differences. */
function filtered(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): Uint8Array {
  const row = w * 3, out = new Uint8Array((row + 1) * h);
  let prev = new Uint8Array(row), now = new Uint8Array(row), best = new Uint8Array(row), trial = new Uint8Array(row);
  for (let y = 0, at = 0, src = 0; y < h; y++) {
    for (let x = 0; x < row; src += 4) { now[x++] = rgba[src]; now[x++] = rgba[src + 1]; now[x++] = rgba[src + 2]; }
    let kind = 0, least = Infinity;
    // 1 Sub, 2 Up, 4 Paeth: with these three a drawn picture compresses as well as with all five, in less time.
    for (const filter of [2, 1, 4]) {
      let sum = 0;
      if (filter === 2) for (let x = 0; x < row; x++) { const v = (now[x] - prev[x]) & 255; trial[x] = v; sum += v < 128 ? v : 256 - v; }
      else if (filter === 1) for (let x = 0; x < row; x++) { const v = (now[x] - (x > 2 ? now[x - 3] : 0)) & 255; trial[x] = v; sum += v < 128 ? v : 256 - v; }
      else for (let x = 0; x < row && sum < least; x++) {
        const a = x > 2 ? now[x - 3] : 0, b = prev[x], c = x > 2 ? prev[x - 3] : 0, pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
        const v = (now[x] - (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255; trial[x] = v; sum += v < 128 ? v : 256 - v;
      }
      if (sum < least) { least = sum; kind = filter; [best, trial] = [trial, best]; }
      if (!sum) break;
    }
    out[at++] = kind; out.set(best, at); at += row;
    [prev, now] = [now, prev];
  }
  return out;
}

const word = (n: number) => new Uint8Array([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
function chunk(name: string, body: Uint8Array): Uint8Array {
  const out = new Uint8Array(body.length + 12);
  out.set(word(body.length)); for (let i = 0; i < 4; i++) out[4 + i] = name.charCodeAt(i);
  out.set(body, 8); out.set(word((crc32(out.subarray(4, 8 + body.length)) ^ 0xffffffff) >>> 0), 8 + body.length);
  return out;
}

export async function encodePng(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, deflate: Deflate): Promise<Uint8Array> {
  const head = new Uint8Array(13); head.set(word(w)); head.set(word(h), 4); head.set([8, 2, 0, 0, 0], 8);
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("sRGB", new Uint8Array([0])), chunk("IDAT", await deflate(filtered(rgba, w, h))), chunk("IEND", new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

export interface ImageFacts { type: "png" | "jpeg" | "webp" | "other"; width: number; height: number; alpha: boolean; bits: number }
/** What a picture file says of itself, read from its first bytes. */
export function readImage(b: Uint8Array): ImageFacts {
  const u16 = (i: number) => (b[i] << 8) | b[i + 1], u32 = (i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
  if (b.length > 33 && b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71) {
    const kind = b[25]; let alpha = kind === 4 || kind === 6;
    for (let i = 8; !alpha && i + 8 < b.length; i += 12 + u32(i)) { const name = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]); if (name === "tRNS") alpha = true; if (name === "IDAT") break; }
    return { type: "png", width: u32(16), height: u32(20), alpha, bits: b[24] };
  }
  if (b[0] === 0xff && b[1] === 0xd8) for (let i = 2; i + 9 < b.length; ) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { type: "jpeg", width: u16(i + 7), height: u16(i + 5), alpha: false, bits: b[i + 4] };
    i += m === 0x01 || (m >= 0xd0 && m <= 0xd9) ? 2 : 2 + u16(i + 2);
  }
  // WebP, for raw screenshots only: neither store takes it. "RIFF....WEBP", then a chunk whose kind says where the size stands.
  if (b.length > 30 && b[0] === 82 && b[1] === 73 && b[8] === 87 && b[9] === 69) {
    const kind = b[15], u24 = (i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16), size = kind === 88 ? [u24(24) + 1, u24(27) + 1] : kind === 76 ? [((b[21] | (b[22] << 8)) & 0x3fff) + 1, (((b[22] >> 6) | (b[23] << 2) | (b[24] << 10)) & 0x3fff) + 1] : [u24(26) & 0x3fff, (u24(28)) & 0x3fff];
    return { type: "webp", width: size[0], height: size[1], alpha: false, bits: 8 };
  }
  return { type: "other", width: 0, height: 0, alpha: false, bits: 0 };
}
