/**
 * An app as its page in the App Store or on Google Play shows it to everyone: its name, its icon and the pictures on it. A
 * set can start from there (the page's link field, `init --from`), so nobody has to look for screenshots their own store
 * page already holds.
 */
import type { Device, Store } from "./stores";

export interface StoreLink { store: Store; /** The App Store's number, or Google Play's package name. */ id: string; country: string }
export interface ListedPicture { device: Device; /** The picture's address without a size. */ base: string }
export interface Listing extends StoreLink { name: string; maker: string; icon: string; description: string; pictures: ListedPicture[] }

const ID = { "app-store": /^\d{6,12}$/, "google-play": /^[A-Za-z][\w]*(\.[A-Za-z][\w]*)+$/ } as const;
export const isLink = (link: StoreLink): boolean => ID[link.store]?.test(link.id) && link.id.length <= 150 && /^[a-z]{2}$/.test(link.country);

/** The app a pasted text means: a store link in any of its forms, "id123456789", or a package name. */
export function linkOf(pasted: string): StoreLink | undefined {
  const text = pasted.trim(), found = (store: Store, id: string | undefined, country?: string | null): StoreLink | undefined => { const link = { store, id: id ?? "", country: /^[a-z]{2}$/i.test(country ?? "") ? country!.toLowerCase() : "us" }; return isLink(link) ? link : undefined; };
  const apple = /(?:apps|itunes)\.apple\.com\/(?:([a-z]{2})\/)?\S*?\bid(\d{6,12})\b/i.exec(text);
  if (apple) return found("app-store", apple[2], apple[1]);
  const play = /play\.google\.com\/store\/apps\/details\/?\S*?[?&]id=([\w.]+)/i.exec(text);
  if (play) return found("google-play", play[1], /[?&]gl=([a-z]{2})\b/i.exec(text)?.[1]);
  return found("app-store", /^(?:id)?(\d{6,12})$/i.exec(text)?.[1]) ?? found("google-play", text);
}
/** A link as short as it can be said. */
export const saysLink = (link: StoreLink): string => `${link.store === "app-store" ? `id${link.id}` : link.id}`;
export const pageOf = (link: StoreLink): string => (link.store === "app-store" ? `https://apps.apple.com/${link.country}/app/id${link.id}` : `https://play.google.com/store/apps/details?id=${link.id}&gl=${link.country.toUpperCase()}`);

/** small: to look at and to read. full: what a set is drawn from. original: the file as the store holds it. */
export type Size = "small" | "full" | "original";
export function sized(base: string, size: Size): string {
  if (/\.mzstatic\.com\//.test(base)) return `${base}/${{ small: "440x3000bb.jpg", full: "3000x3000bb-95.jpg", original: "3000x3000bb.png" }[size]}`;
  return `${base}=${{ small: "w440-h960-rj", full: "w3000-h3000", original: "w3000-h3000" }[size]}`;
}
const iconAt = (address: string) => address.replace(/\/[^/]*$/, "/1024x1024bb.png");
/** Only the two stores' own picture servers are ever read from. */
const onStore = (address: unknown): address is string => typeof address === "string" && /^https:\/\/(is\d+-ssl\.mzstatic\.com\/image\/|play-lh\.googleusercontent\.com\/)[^\s"'<>]+$/.test(address);
const plain = (html: string) => html.replace(/&#(x?)([0-9a-f]+);/gi, (_, hex: string, n: string) => String.fromCodePoint(parseInt(n, hex ? 16 : 10) || 32)).replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** Apple's public lookup of one app. */
export function readApple(answer: unknown, link: StoreLink): Listing | undefined {
  const app = ((answer as { results?: Record<string, unknown>[] })?.results ?? []).find((r) => String(r.trackId) === link.id && /software/i.test(`${r.wrapperType} ${r.kind}`));
  if (!app) return undefined;
  const take = (key: string, device: Device): ListedPicture[] => (Array.isArray(app[key]) ? app[key] : []).filter(onStore).map((address) => ({ device, base: address.replace(/\/[^/]*$/, "") })), mac = app.kind === "mac-software";
  return { ...link, name: String(app.trackName ?? ""), maker: String(app.sellerName ?? app.artistName ?? ""), icon: onStore(app.artworkUrl512) ? iconAt(app.artworkUrl512) : "", description: String(app.description ?? "").slice(0, 1200), pictures: [...take("screenshotUrls", mac ? "mac" : "iphone"), ...take("ipadScreenshotUrls", "ipad")] };
}
/** Google Play's page of one app. */
export function readPlay(html: string, link: StoreLink): Listing | undefined {
  const data = /<script type="application\/ld\+json"[^>]*>(\{[\s\S]*?\})<\/script>/.exec(html);
  let about: { name?: string; description?: string; image?: string; author?: { name?: string } } = {};
  try { about = JSON.parse(data?.[1] ?? "{}") as typeof about; } catch { /* the page's own title is read instead */ }
  const name = about.name || plain(/<h1[^>]*>(?:<[^>]+>)*([^<]+)/.exec(html)?.[1] ?? "");
  if (!name) return undefined;
  const bases = [...html.matchAll(/data-screenshot-index="\d+"[^>]*><img src="(https:\/\/play-lh\.googleusercontent\.com\/[\w-]+)=/g)].map((m) => m[1]);
  return { ...link, name, maker: about.author?.name ?? "", icon: onStore(about.image) ? `${about.image.replace(/=[^/]*$/, "")}=w512-h512` : "", description: (about.description ?? "").slice(0, 1200), pictures: [...new Set(bases)].map((base) => ({ device: "android" as const, base })) };
}

/** The most pictures of a page that are looked at: a phone's ten and a tablet's ten. */
export const LISTED = 20;
/** Which pictures these are, in a few characters: words written for them belong to no others. */
export function printOf(listing: Listing): string {
  let a = 0x811c9dc5, b = 0x9e3779b1;
  for (const char of listing.pictures.slice(0, LISTED).map((p) => p.base).join(" ")) { const c = char.charCodeAt(0); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995); }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

/** Asks once more after a miss: one lost picture of twenty is a moment of the network, not a page that cannot be read. */
export async function twice<T>(ask: () => Promise<T>): Promise<T> {
  try { return await ask(); } catch { await new Promise((next) => setTimeout(next, 500)); return ask(); }
}

type Get = (address: string, init?: { headers?: Record<string, string>; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown>; text(): Promise<string> }>;
/** Reads the listing from the store itself; undefined when that store has no such app. */
export async function readListing(link: StoreLink, get: Get = fetch): Promise<Listing | undefined> {
  const signal = AbortSignal.timeout(12_000);
  if (link.store === "app-store") {
    const res = await get(`https://itunes.apple.com/lookup?id=${link.id}&country=${link.country}`, { signal });
    if (!res.ok) throw new Error(`the App Store answered ${res.status}`);
    return readApple(await res.json(), link);
  }
  const res = await get(`https://play.google.com/store/apps/details?id=${encodeURIComponent(link.id)}&gl=${link.country}`, { signal, headers: { "Accept-Language": "en-US,en;q=0.8" } });
  if (res.status === 404) return undefined;
  if (!res.ok) throw new Error(`Google Play answered ${res.status}`);
  return readPlay(await res.text(), link);
}
