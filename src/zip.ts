/** A plain ZIP: the pictures in it are compressed already, so they are stored as they are. Handed back in parts, for a Blob. */
import { crc32 } from "./png";

export interface ZipEntry { path: string; size: number; crc: number; body: BlobPart }
export const zipCrc = (bytes: Uint8Array) => (crc32(bytes) ^ 0xffffffff) >>> 0;

export function zipParts(entries: ZipEntry[], when = new Date()): BlobPart[] {
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1), date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  const parts: BlobPart[] = [], central: Uint8Array<ArrayBuffer>[] = [];
  let at = 0, dirSize = 0;
  for (const e of entries) {
    const name = new TextEncoder().encode(e.path);
    const local = new DataView(new ArrayBuffer(30)), dir = new DataView(new ArrayBuffer(46));
    local.setUint32(0, 0x04034b50, true); dir.setUint32(0, 0x02014b50, true);
    dir.setUint16(4, 20, true);
    // Both headers hold the same fields, two bytes apart. 0x800: the names are UTF-8.
    for (const [view, o] of [[local, 4], [dir, 6]] as [DataView, number][]) {
      view.setUint16(o, 20, true); view.setUint16(o + 2, 0x800, true); view.setUint16(o + 4, 0, true); view.setUint16(o + 6, time, true); view.setUint16(o + 8, date, true);
      view.setUint32(o + 10, e.crc, true); view.setUint32(o + 14, e.size, true); view.setUint32(o + 18, e.size, true); view.setUint16(o + 22, name.length, true);
    }
    dir.setUint32(42, at, true);
    parts.push(local.buffer as ArrayBuffer, name, e.body);
    central.push(new Uint8Array(dir.buffer as ArrayBuffer), name);
    at += 30 + name.length + e.size; dirSize += 46 + name.length;
  }
  if (at > 0xffffffff) throw new Error("The set is over 4 GB: make it in two parts.");
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true); end.setUint32(12, dirSize, true); end.setUint32(16, at, true);
  return [...parts, ...central, end.buffer as ArrayBuffer];
}
