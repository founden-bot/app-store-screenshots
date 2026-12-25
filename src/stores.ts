/**
 * What the two stores take: their picture sizes and their languages. One table for the page, the command line tool and the
 * size guide. Read from the stores themselves on 25 December 2026:
 *   https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/
 *   https://developer.apple.com/help/app-store-connect/reference/app-information/app-store-localizations/
 *   https://support.google.com/googleplay/android-developer/answer/9866151 and /9844778
 */
export type Store = "app-store" | "google-play";
/** What a raw screenshot was taken on. */
export type Device = "iphone" | "duo-outer" | "duo-inner" | "ipad" | "mac" | "android" | "tablet";
export type Script = "Latn" | "Cyrl" | "Grek" | "Arab" | "Urdu" | "Hebr" | "Deva" | "Beng" | "Gujr" | "Guru" | "Knda" | "Mlym" | "Orya" | "Taml" | "Telu" | "Sinh" | "Thai" | "Laoo" | "Khmr" | "Mymr" | "Geor" | "Armn" | "Ethi" | "Jpan" | "Kore" | "Hans" | "Hant";

export interface Slot {
  id: string;
  store: Store;
  name: string;
  /** Portrait size; a landscape screenshot gets the same size turned. */
  w: number;
  h: number;
  /** The raw screenshots it can be made from, best first. */
  from: Device[];
  /** The tablet it is for, where screenshots of both kinds were given. */
  inches?: 7 | 10;
  /** The store asks for it whenever the app runs on that device; the others are made only when asked for. */
  required: boolean;
  /** The most pictures the store takes in it. */
  most: number;
  /** Folder name for a person who uploads by hand. */
  folder: string;
  /** Where fastlane's supply looks (Google Play). deliver tells App Store sizes apart by their pixels. */
  supply?: string;
  note?: string;
}

export const SLOTS: Slot[] = [
  { id: "iphone-69", store: "app-store", name: "iPhone 6.9\"", w: 1320, h: 2868, from: ["iphone"], required: true, most: 10, folder: "iphone-6.9", note: "Apple scales this one down for every smaller iPhone." },
  { id: "duo-inner", store: "app-store", name: "iPhone Duo, inner display", w: 2007, h: 2853, from: ["duo-inner"], required: true, most: 10, folder: "iphone-duo-inner", note: "Required from April 2027 for apps built with the iOS 27.1 SDK or later." },
  { id: "duo-outer", store: "app-store", name: "iPhone Duo, outer display", w: 1398, h: 2034, from: ["duo-outer"], required: true, most: 10, folder: "iphone-duo-outer", note: "Required from April 2027 for apps built with the iOS 27.1 SDK or later." },
  { id: "ipad-13", store: "app-store", name: "iPad 13\"", w: 2064, h: 2752, from: ["ipad"], required: true, most: 10, folder: "ipad-13", note: "Required when the app runs on iPad. Apple scales it down for smaller iPads." },
  { id: "mac", store: "app-store", name: "Mac", w: 1800, h: 2880, from: ["mac"], required: true, most: 10, folder: "mac" },
  { id: "iphone-65", store: "app-store", name: "iPhone 6.5\"", w: 1284, h: 2778, from: ["iphone"], required: false, most: 10, folder: "iphone-6.5" },
  { id: "iphone-63", store: "app-store", name: "iPhone 6.3\"", w: 1206, h: 2622, from: ["iphone"], required: false, most: 10, folder: "iphone-6.3" },
  { id: "iphone-61", store: "app-store", name: "iPhone 6.1\"", w: 1170, h: 2532, from: ["iphone"], required: false, most: 10, folder: "iphone-6.1" },
  { id: "iphone-55", store: "app-store", name: "iPhone 5.5\"", w: 1242, h: 2208, from: ["iphone"], required: false, most: 10, folder: "iphone-5.5" },
  { id: "ipad-11", store: "app-store", name: "iPad 11\"", w: 1668, h: 2420, from: ["ipad"], required: false, most: 10, folder: "ipad-11" },
  { id: "phone", store: "google-play", name: "Phone", w: 1080, h: 1920, from: ["android", "iphone"], required: true, most: 8, folder: "phone", supply: "phoneScreenshots", note: "9:16 at 1080 pixels or more is what Google asks of an app it may recommend." },
  { id: "tablet-7", store: "google-play", name: "7-inch tablet", w: 1080, h: 1920, from: ["tablet", "ipad"], inches: 7, required: true, most: 8, folder: "tablet-7", supply: "sevenInchScreenshots" },
  { id: "tablet-10", store: "google-play", name: "10-inch tablet", w: 1440, h: 2560, from: ["tablet", "ipad"], inches: 10, required: true, most: 8, folder: "tablet-10", supply: "tenInchScreenshots" },
];
/** Google Play's wide picture at the top of a listing. */
export const FEATURE = { id: "feature", store: "google-play" as Store, name: "Feature graphic", w: 1024, h: 500, folder: "feature-graphic" };

/** Every size Apple takes, portrait, by device: a raw screenshot is recognised by it, and `check` judges by it. */
export const APPLE_SIZES: Record<"iphone" | "duo-outer" | "duo-inner" | "ipad" | "mac", [number, number][]> = {
  iphone: [[1260, 2736], [1290, 2796], [1320, 2868], [1284, 2778], [1242, 2688], [1179, 2556], [1206, 2622], [1170, 2532], [1125, 2436], [1080, 2340], [1242, 2208], [750, 1334], [640, 1136], [640, 1096], [640, 960], [640, 920]],
  "duo-outer": [[1398, 2034]],
  "duo-inner": [[2007, 2853]],
  ipad: [[2064, 2752], [2048, 2732], [1488, 2266], [1512, 2316], [1668, 2420], [1668, 2388], [1640, 2360], [1668, 2224], [1536, 2048], [1536, 2008], [768, 1024], [768, 1004]],
  mac: [[800, 1280], [900, 1440], [1600, 2560], [1800, 2880]],
};

/** What a screenshot was most likely taken on, from its pixels; a folder or file name that says it wins. */
export function deviceOf(width: number, height: number, hint = ""): Device {
  // Whole words only: "gameplay.png" and "display.png" say nothing of Google Play.
  const words = new Set(hint.split(/[^A-Za-z]+/).map((w) => w.toLowerCase())), says = (...some: string[]) => some.some((w) => words.has(w));
  const portrait = height >= width, [w, h] = portrait ? [width, height] : [height, width], ratio = h / w;
  if (says("duo") && says("inner")) return "duo-inner";
  if (says("duo") && says("outer")) return "duo-outer";
  if (says("ipad", "ipados")) return "ipad";
  if (says("iphone", "ios")) return "iphone";
  if (says("tablet", "seveninchscreenshots", "teninchscreenshots")) return "tablet";
  if (says("android", "pixel", "galaxy", "play", "phone", "phonescreenshots")) return ratio < 1.7 ? "tablet" : "android";
  if (says("mac", "macos", "desktop")) return "mac";
  const is = (d: keyof typeof APPLE_SIZES) => APPLE_SIZES[d].some(([a, b]) => a === w && b === h);
  if (is("duo-inner")) return "duo-inner";
  if (is("duo-outer")) return "duo-outer";
  if (is("ipad")) return "ipad";
  if (!portrait && (is("mac") || ratio < 1.75)) return "mac";
  if (w === 1080 && h === 2340) return "android"; // far more Android phones than iPhone minis take this size
  if (is("iphone")) return "iphone";
  return ratio < 1.7 ? "tablet" : "android";
}

export interface Language {
  /** The one id used in a project; the stores' own codes are beside it. */
  id: string;
  name: string;
  /** Its own name for itself, as its readers write it. */
  own: string;
  script: Script;
  rtl?: boolean;
  appStore?: string;
  play?: string;
}
const L = (id: string, name: string, own: string, script: Script, appStore: string | null, play: string | null): Language =>
  ({ id, name, own, script, ...(script === "Arab" || script === "Urdu" || script === "Hebr" ? { rtl: true } : {}), ...(appStore ? { appStore } : {}), ...(play ? { play } : {}) });

export const LANGUAGES: Language[] = [
  L("en-US", "English (US)", "English", "Latn", "en-US", "en-US"),
  L("en-GB", "English (UK)", "English (UK)", "Latn", "en-GB", "en-GB"),
  L("en-AU", "English (Australia)", "English (Australia)", "Latn", "en-AU", "en-AU"),
  L("en-CA", "English (Canada)", "English (Canada)", "Latn", "en-CA", "en-CA"),
  L("de", "German", "Deutsch", "Latn", "de-DE", "de-DE"),
  L("fr", "French", "Français", "Latn", "fr-FR", "fr-FR"),
  L("fr-CA", "French (Canada)", "Français (Canada)", "Latn", "fr-CA", "fr-CA"),
  L("es", "Spanish (Spain)", "Español (España)", "Latn", "es-ES", "es-ES"),
  L("es-419", "Spanish (Latin America)", "Español (Latinoamérica)", "Latn", "es-MX", "es-419"),
  L("es-US", "Spanish (US)", "Español (Estados Unidos)", "Latn", null, "es-US"),
  L("it", "Italian", "Italiano", "Latn", "it", "it-IT"),
  L("pt-BR", "Portuguese (Brazil)", "Português (Brasil)", "Latn", "pt-BR", "pt-BR"),
  L("pt-PT", "Portuguese (Portugal)", "Português (Portugal)", "Latn", "pt-PT", "pt-PT"),
  L("nl", "Dutch", "Nederlands", "Latn", "nl-NL", "nl-NL"),
  L("ja", "Japanese", "日本語", "Jpan", "ja", "ja-JP"),
  L("ko", "Korean", "한국어", "Kore", "ko", "ko-KR"),
  L("zh-Hans", "Chinese (Simplified)", "简体中文", "Hans", "zh-Hans", "zh-CN"),
  L("zh-Hant", "Chinese (Traditional)", "繁體中文", "Hant", "zh-Hant", "zh-TW"),
  L("zh-HK", "Chinese (Hong Kong)", "繁體中文（香港）", "Hant", null, "zh-HK"),
  L("ar", "Arabic", "العربية", "Arab", "ar-SA", "ar"),
  L("he", "Hebrew", "עברית", "Hebr", "he", "iw-IL"),
  L("tr", "Turkish", "Türkçe", "Latn", "tr", "tr-TR"),
  L("ru", "Russian", "Русский", "Cyrl", "ru", "ru-RU"),
  L("uk", "Ukrainian", "Українська", "Cyrl", "uk", "uk"),
  L("pl", "Polish", "Polski", "Latn", "pl", "pl-PL"),
  L("cs", "Czech", "Čeština", "Latn", "cs", "cs-CZ"),
  L("sk", "Slovak", "Slovenčina", "Latn", "sk", "sk"),
  L("sl", "Slovenian", "Slovenščina", "Latn", "sl-SI", "sl"),
  L("hr", "Croatian", "Hrvatski", "Latn", "hr", "hr"),
  L("hu", "Hungarian", "Magyar", "Latn", "hu", "hu-HU"),
  L("ro", "Romanian", "Română", "Latn", "ro", "ro"),
  L("el", "Greek", "Ελληνικά", "Grek", "el", "el-GR"),
  L("sv", "Swedish", "Svenska", "Latn", "sv", "sv-SE"),
  L("da", "Danish", "Dansk", "Latn", "da", "da-DK"),
  L("no", "Norwegian", "Norsk", "Latn", "no", "no-NO"),
  L("fi", "Finnish", "Suomi", "Latn", "fi", "fi-FI"),
  L("ca", "Catalan", "Català", "Latn", "ca", "ca"),
  L("id", "Indonesian", "Bahasa Indonesia", "Latn", "id", "id"),
  L("ms", "Malay", "Bahasa Melayu", "Latn", "ms", "ms"),
  L("vi", "Vietnamese", "Tiếng Việt", "Latn", "vi", "vi"),
  L("th", "Thai", "ไทย", "Thai", "th", "th"),
  L("hi", "Hindi", "हिन्दी", "Deva", "hi", "hi-IN"),
  L("bn", "Bangla", "বাংলা", "Beng", "bn-BD", "bn-BD"),
  L("gu", "Gujarati", "ગુજરાતી", "Gujr", "gu-IN", "gu"),
  L("kn", "Kannada", "ಕನ್ನಡ", "Knda", "kn-IN", "kn-IN"),
  L("ml", "Malayalam", "മലയാളം", "Mlym", "ml-IN", "ml-IN"),
  L("mr", "Marathi", "मराठी", "Deva", "mr-IN", "mr-IN"),
  L("or", "Odia", "ଓଡ଼ିଆ", "Orya", "or-IN", null),
  L("pa", "Punjabi", "ਪੰਜਾਬੀ", "Guru", "pa-IN", "pa"),
  L("ta", "Tamil", "தமிழ்", "Taml", "ta-IN", "ta-IN"),
  L("te", "Telugu", "తెలుగు", "Telu", "te-IN", "te-IN"),
  L("ur", "Urdu", "اردو", "Urdu", "ur-PK", "ur"),
  L("fa", "Persian", "فارسی", "Arab", null, "fa"),
  L("fil", "Filipino", "Filipino", "Latn", null, "fil"),
  L("bg", "Bulgarian", "Български", "Cyrl", null, "bg"),
  L("sr", "Serbian", "Српски", "Cyrl", null, "sr"),
  L("mk", "Macedonian", "Македонски", "Cyrl", null, "mk-MK"),
  L("be", "Belarusian", "Беларуская", "Cyrl", null, "be"),
  L("kk", "Kazakh", "Қазақ тілі", "Cyrl", null, "kk"),
  L("ky", "Kyrgyz", "Кыргызча", "Cyrl", null, "ky-KG"),
  L("mn", "Mongolian", "Монгол", "Cyrl", null, "mn-MN"),
  L("lt", "Lithuanian", "Lietuvių", "Latn", null, "lt"),
  L("lv", "Latvian", "Latviešu", "Latn", null, "lv"),
  L("et", "Estonian", "Eesti", "Latn", null, "et"),
  L("is", "Icelandic", "Íslenska", "Latn", null, "is-IS"),
  L("sq", "Albanian", "Shqip", "Latn", null, "sq"),
  L("az", "Azerbaijani", "Azərbaycan", "Latn", null, "az-AZ"),
  L("eu", "Basque", "Euskara", "Latn", null, "eu-ES"),
  L("gl", "Galician", "Galego", "Latn", null, "gl-ES"),
  L("rm", "Romansh", "Rumantsch", "Latn", null, "rm"),
  L("af", "Afrikaans", "Afrikaans", "Latn", null, "af"),
  L("sw", "Swahili", "Kiswahili", "Latn", null, "sw"),
  L("ka", "Georgian", "ქართული", "Geor", null, "ka-GE"),
  L("hy", "Armenian", "Հայերեն", "Armn", null, "hy-AM"),
  L("am", "Amharic", "አማርኛ", "Ethi", null, "am"),
  L("ne", "Nepali", "नेपाली", "Deva", null, "ne-NP"),
  L("si", "Sinhala", "සිංහල", "Sinh", null, "si-LK"),
  L("km", "Khmer", "ខ្មែរ", "Khmr", null, "km-KH"),
  L("lo", "Lao", "ລາວ", "Laoo", null, "lo-LA"),
  L("my", "Burmese", "မြန်မာ", "Mymr", null, "my-MM"),
];

const BY_CODE = new Map<string, Language>();
for (const l of LANGUAGES) for (const code of [l.id, l.appStore, l.play]) if (code && !BY_CODE.has(code.toLowerCase())) BY_CODE.set(code.toLowerCase(), l);
for (const [alias, id] of Object.entries({ en: "en-US", "es-mx": "es-419", pt: "pt-BR", zh: "zh-Hans", iw: "he", nb: "no", "nb-no": "no", in: "id", "zh-hans-cn": "zh-Hans", "zh-hant-tw": "zh-Hant" })) if (!BY_CODE.has(alias)) BY_CODE.set(alias, LANGUAGES.find((l) => l.id === id)!);
/** A language by any code the stores or a developer's folders use: "de", "de-DE", "de_DE", "values-de". */
export const languageOf = (code: string): Language | undefined => BY_CODE.get(code.trim().replace(/_/g, "-").replace(/^values-/, "").replace(/^([a-z]{2,3})-r([A-Z]{2})$/, "$1-$2").toLowerCase());
