/**
 * The key a paid order gives. It is checked where it is used, in the browser or on the maker's own computer, against a public
 * key: nothing is sent anywhere. `SP1.<order, plan, app and day>.<signature>`, base64url, ECDSA P-256 over the first two parts.
 * The app stands in it as a fingerprint of its name, never the name: an app that is not out yet is nobody's business.
 */
export const PUBLIC_KEY = "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEjWe5-c7eutBShzUIvCgMuQazEzdlI8Ueq8cyDItRd6thlY8Lu7UVvuwfcJWtHlH7Kirbyt3G9oorXTO9NdvBfg";

export interface OrderKey { id: string; /** One app, or every app of the buyer. */ plan: "app" | "all"; app?: string; at: string }

const bytes = (text: string) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const plainName = (name: string) => name.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
export async function appPrint(name: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`snapapp-store-pictures:${plainName(name)}`)));
  return [...hash.slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function verifyKey(key: string | null | undefined): Promise<OrderKey | null> {
  const parts = (key ?? "").trim().split(".");
  if (parts.length !== 3 || parts[0] !== "SP1") return null;
  try {
    const publicKey = await crypto.subtle.importKey("spki", bytes(PUBLIC_KEY), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    if (!(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, publicKey, bytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`)))) return null;
    return JSON.parse(new TextDecoder().decode(bytes(parts[1]))) as OrderKey;
  } catch { return null; }
}
/** Whether this key opens the set of this app. */
export async function opens(key: string | null | undefined, app: string): Promise<{ key: OrderKey; ok: boolean } | null> {
  const found = await verifyKey(key);
  return found && { key: found, ok: found.plan === "all" || found.app === (await appPrint(app)) };
}
