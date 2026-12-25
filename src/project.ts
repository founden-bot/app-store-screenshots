/**
 * A set as data: which screens, which words, which languages, which look. The page and the command line tool read and write
 * this one file, and everything a store gets follows from it and from the raw screenshots.
 */
import type { Focus, Picture, SetInput } from "./draw";
import type { Shot } from "./device";
import { FEATURE, LANGUAGES, SLOTS, languageOf, type Device, type Language, type Slot, type Store } from "./stores";
import type { Layout } from "./styles";
import { plainCaption } from "./text";

/** Words per language id, for example { "en-US": "Every run in *one place*", "de": "Alle Läufe an einem Ort" }. */
export type Words = Record<string, string>;
export interface ProjectPicture { /** Name of the raw screenshot, without its folder and extension. */ screen: string; caption: Words; sub?: Words; layout?: Layout; focus?: Focus }
export interface Project {
  app: string;
  /** The store page it was started from: "id123456789" or a package name. */
  from?: string;
  /** The language the words were written in first. */
  source: string;
  languages: string[];
  stores?: Store[];
  style: string;
  /** The brand colour, as #RRGGBB. */
  color: string;
  /** One flat ground for every picture, as #RRGGBB; left out, the look makes its own from the colour. */
  background?: string;
  /** Draw the device around the screen; left out, the style decides. */
  frame?: boolean;
  /** Path of the app's icon, for the feature graphic. */
  icon?: string;
  pictures: ProjectPicture[];
  /** Google Play's wide picture; left out, the first picture's words are used. */
  feature?: { caption: Words } | false;
  /** Smaller or older sizes to make as well, by id (see SLOTS). */
  extra?: string[];
}

export interface Raw { screen: string; language?: string; device: Device; /** Of a tablet, when its name says it. */ inches?: 7 | 10; width: number; height: number }

const base = (id: string) => id.split("-")[0];
/** The words for a language: its own, else those of the same language elsewhere (French for Canada from French). Chinese scripts are never swapped. */
export function wordsFor(words: Words | undefined, id: string): string | undefined {
  if (!words) return undefined;
  if (words[id] !== undefined) return words[id];
  if (id === "zh-Hans") return undefined;
  if (id === "zh-HK") return words["zh-Hant"];
  const near = Object.keys(words).find((k) => base(k) === base(id) && base(id) !== "zh");
  return near === undefined ? undefined : words[near];
}

/** Two addresses of one screen: a landscape phone in a portrait set is still that screen. */
export interface SlotPlan { slot: Slot; device: Device; w: number; h: number }

/** The sizes this set is made in: every one a store asks for that these screenshots can fill, and the extra ones named. */
export function slotsOf(project: Project, raws: Raw[]): SlotPlan[] {
  const stores = project.stores ?? ["app-store", "google-play"], screens = project.pictures.map((p) => p.screen), plans: SlotPlan[] = [];
  for (const slot of SLOTS) {
    if (!stores.includes(slot.store) || (!slot.required && !project.extra?.includes(slot.id))) continue;
    let device: Device | undefined, most = 0;
    for (const d of slot.from) { const count = screens.filter((s) => raws.some((r) => r.device === d && r.screen === s)).length; if (count > most) { most = count; device = d; } }
    if (!device) continue;
    const all = raws.filter((r) => r.device === device && screens.includes(r.screen)), own = all.filter((r) => r.inches === slot.inches), mine = slot.inches && own.length ? own : all, lying = mine.filter((r) => r.width > r.height).length > mine.length / 2;
    plans.push({ slot, device, w: lying ? slot.h : slot.w, h: lying ? slot.w : slot.h });
  }
  return plans;
}

/** The raw screenshot for a screen in a language: that language's own, else the source language's, else the one that says none. */
export function rawFor<R extends Raw>(raws: R[], screen: string, device: Device, language: string, source: string, inches?: 7 | 10): R | undefined {
  const all = raws.filter((r) => r.screen === screen && r.device === device), mine = inches ? [...all].sort((a, b) => Number(b.inches === inches) - Number(a.inches === inches)) : all, near = (id: string) => mine.find((r) => r.language === id) ?? mine.find((r) => r.language && base(r.language) === base(id) && base(id) !== "zh");
  return near(language) ?? mine.find((r) => !r.language) ?? near(source) ?? mine[0];
}

/** Fits a screen into a store that asks for another device: the App Store's phone frame never stands in Google Play. */
export const deviceIn = (device: Device, store: Store): Device => (store === "google-play" ? (device === "iphone" ? "android" : device === "ipad" ? "tablet" : device) : device);

export interface SetFile<R extends Raw = Raw> { path: string; index: number; picture: ProjectPicture; raw: R; caption: string; sub?: string }
export interface SetJob<R extends Raw = Raw> { kind: "pictures"; plan: SlotPlan; language: Language; files: SetFile<R>[] }
export interface FeatureJob<R extends Raw = Raw> { kind: "feature"; language: Language; path: string; words: string; raws: R[] }
export type Job<R extends Raw = Raw> = SetJob<R> | FeatureJob<R>;
/** By hand: folders named for a person. fastlane: the folders `deliver` and `supply` upload from as they are. */
export type Folders = "plain" | "fastlane";
export interface Missing { language: string; what: string }

const two = (n: number) => String(n).padStart(2, "0");
const codeIn = (language: Language, store: Store) => (store === "app-store" ? language.appStore : language.play);
const folderName = (language: Language, code: string) => `${language.name.replace(/[()]/g, "")} ${code}`;

/** Everything there is to draw, with the file each picture becomes, and what is still missing. */
export function jobsOf<R extends Raw>(project: Project, raws: R[], folders: Folders = "plain", type: "png" | "jpg" = "png"): { jobs: Job<R>[]; missing: Missing[]; plans: SlotPlan[] } {
  const plans = slotsOf(project, raws), jobs: Job<R>[] = [], missing: Missing[] = [], stores = project.stores ?? ["app-store", "google-play"];
  const languages = [...new Set(project.languages)].map((id) => languageOf(id)).filter((l): l is Language => Boolean(l));
  for (const language of languages) {
    for (const plan of plans) {
      const code = codeIn(language, plan.slot.store);
      if (!code) continue;
      const files: SetFile<R>[] = [];
      for (const picture of project.pictures) {
        if (files.length >= plan.slot.most) break;
        const raw = rawFor(raws, picture.screen, plan.device, language.id, project.source, plan.slot.inches);
        if (!raw) continue;
        const caption = wordsFor(picture.caption, language.id);
        if (caption === undefined && Object.values(picture.caption).some((c) => c.trim())) missing.push({ language: language.id, what: picture.screen });
        const n = files.length + 1;
        const path = plan.slot.store === "app-store"
          ? folders === "fastlane" ? `fastlane/screenshots/${code}/${plan.slot.folder}_${two(n)}.${type}` : `App Store/${folderName(language, code)}/${plan.slot.folder}/${two(n)}.${type}`
          : folders === "fastlane" ? `fastlane/metadata/android/${code}/images/${plan.slot.supply}/${n}.${type}` : `Google Play/${folderName(language, code)}/${plan.slot.folder}/${two(n)}.${type}`;
        files.push({ path, index: n - 1, picture, raw, caption: caption ?? wordsFor(picture.caption, project.source) ?? "", sub: wordsFor(picture.sub, language.id) });
      }
      if (files.length) jobs.push({ kind: "pictures", plan, language, files });
    }
    if (project.feature !== false && stores.includes("google-play") && language.play && project.pictures.length) {
      const words = wordsFor(project.feature?.caption, language.id) ?? wordsFor(project.pictures[0].caption, language.id) ?? "";
      // A set with nothing for Google Play, a Mac app's for example, has no banner there either.
      const phone = plans.find((p) => p.slot.store === "google-play");
      if (phone) jobs.push({ kind: "feature", language, words: plainCaption(words), raws: project.pictures.slice(0, 2).map((p) => rawFor(raws, p.screen, phone.device, language.id, project.source)).filter((r): r is R => Boolean(r)),
        path: folders === "fastlane" ? `fastlane/metadata/android/${language.play}/images/featureGraphic.${type}` : `Google Play/${folderName(language, language.play)}/${FEATURE.folder}.${type}` });
    }
  }
  const seen = new Set<string>();
  return { jobs, plans, missing: missing.filter((m) => { const k = `${m.language}|${m.what}`; return !seen.has(k) && Boolean(seen.add(k)); }) };
}
export const countFiles = (jobs: Job[]) => jobs.reduce((n, j) => n + (j.kind === "pictures" ? j.files.length : 1), 0);

/** Whether the app on these pictures speaks another language than the words above it: nobody has given screenshots in that one. */
export const borrowed = <R extends Raw>(project: Project, job: Job<R>): boolean => (job.kind === "pictures" ? job.files.map((f) => f.raw) : job.raws).some((raw) => base(raw.language ?? project.source) !== base(job.language.id));

/** One language of one size, ready for `planSet`; `shotOf` hands over the loaded screenshot. */
export function setInput<R extends Raw>(project: Project, job: SetJob<R>, shotOf: (raw: R) => Shot): SetInput {
  const pictures: Picture[] = job.files.map((f) => ({ shot: { ...shotOf(f.raw), device: deviceIn(f.raw.device, job.plan.slot.store) }, caption: f.caption, sub: f.sub, layout: f.picture.layout, focus: f.picture.focus }));
  return { style: project.style, color: project.color, background: project.background, frame: project.frame, language: job.language, pictures, width: job.plan.w, height: job.plan.h };
}

/** What a screen reader says of each picture on Google Play, which asks for it and takes 140 characters. */
export function altTexts(jobs: Job[]): string {
  const cell = (s: string) => `"${s.replace(/"/g, '""')}"`, rows = [["Language", "Picture", "Alt text"].map(cell).join(",")];
  const done = new Set<string>();
  for (const job of jobs) if (job.kind === "pictures" && job.plan.slot.store === "google-play" && !done.has(job.language.id)) {
    done.add(job.language.id);
    for (const f of job.files) rows.push([job.language.play ?? "", String(f.index + 1), [...[f.caption, f.sub].filter(Boolean).map((t) => plainCaption(t!)).join(". ")].slice(0, 140).join("")].map(cell).join(","));
  }
  return `\ufeff${rows.join("\r\n")}\r\n`;
}

/** The languages most apps start with, and every one a store takes. */
export const PRESETS: { id: string; name: string; languages: string[] }[] = [
  { id: "ten", name: "Top 10", languages: ["en-US", "es-419", "pt-BR", "de", "fr", "ja", "ko", "zh-Hans", "it", "ar"] },
  { id: "europe", name: "Europe", languages: ["en-GB", "de", "fr", "es", "it", "nl", "pt-PT", "pl", "sv", "da", "no", "fi", "cs", "el", "hu", "ro", "tr", "uk"] },
  { id: "asia", name: "Asia", languages: ["ja", "ko", "zh-Hans", "zh-Hant", "hi", "id", "ms", "th", "vi", "fil", "bn", "ta", "te", "ur"] },
  { id: "app-store", name: "All of the App Store", languages: LANGUAGES.filter((l) => l.appStore).map((l) => l.id) },
  { id: "all", name: "Both stores, all", languages: LANGUAGES.map((l) => l.id) },
];
