import { availableParallelism } from "node:os";
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { altTexts, appPrint, borrowed, checkFile, checkGroups, countFiles, FEATURE, inOrder, jobsOf, languageOf, LANGUAGES, LAYOUTS, linkOf, opens, planSet, PRESETS, readImage, readListing, readNames, saysLink, setInput, sized, SLOTS, slotsOf, STYLES, twice, type Folders, type Job, type Judged, type Listing, type Project, type Finding, type SetJob } from "../../src/index";
import { guideFrom, serve, type Answer, type Tool } from "./mcp";
import { colorOf, drawJob, forget, host, sheet, shotAt, smaller, type RawFile } from "./node";

const SITE = (process.env.STORE_PICTURES_SITE ?? "https://snapapp.im").replace(/\/$/, ""), PAGE = `${SITE}/app-store-screenshots`, MARK = "snapapp.im preview";
let out: (text: string) => void = (text) => console.log(text);
const say = (...lines: string[]) => out(lines.join("\n"));
class Stop extends Error {}
const stop = (text: string): never => { throw new Stop(text); };
const images = /\.(png|jpe?g)$/i, raw = /\.(png|jpe?g|webp)$/i;

function walk(dir: string, kinds = images): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.name.startsWith(".") || e.name === "node_modules" ? [] : e.isDirectory() ? walk(join(dir, e.name), kinds) : kinds.test(e.name) ? [join(dir, e.name)] : []));
}
/** The raw screenshots of a folder. A picture the size of an icon or a banner is not one. */
function readScreens(dir: string): RawFile[] {
  if (!existsSync(dir)) return stop(`There is no folder ${dir}. Put the raw screenshots there, or name their folder with --screens.`);
  const files = walk(dir, raw).map((path) => { const { width, height } = readImage(readFileSync(path)); return { path: relative(dir, path), full: path, width, height }; }).filter((f) => Math.min(f.width, f.height) >= 320 && Math.max(f.width, f.height) / Math.min(f.width, f.height) > 1.15 && !(f.width === FEATURE.w && f.height === FEATURE.h));
  return readNames(files).map(({ full, ...f }) => ({ ...f, path: full }));
}

interface Settings extends Project { screens: string; folders?: Folders }
const FILE = "store-pictures.json";

function load(file: string): { settings: Settings; dir: string; raws: RawFile[]; icon?: string } {
  if (!existsSync(file)) return stop(`There is no ${file} here. Run "app-store-screenshots init" first.`);
  let settings: Settings;
  try { settings = JSON.parse(readFileSync(file, "utf8")) as Settings; } catch (error) { return stop(`${file} is not valid JSON: ${error instanceof Error ? error.message : error}`); }
  const dir = dirname(resolve(file)), problems: string[] = [];
  if (!settings.app) problems.push(`"app": the app's name is missing`);
  if (!Array.isArray(settings.pictures) || !settings.pictures.length) problems.push(`"pictures" is empty`);
  if (!STYLES.some((s) => s.id === settings.style)) problems.push(`"style": "${settings.style}" is not one of ${STYLES.map((s) => s.id).join(", ")}`);
  if (!/^#[0-9a-f]{6}$/i.test(settings.color ?? "")) problems.push(`"color": "${settings.color}" is not a color like #0075DE`);
  if (settings.background !== undefined && !/^#[0-9a-f]{6}$/i.test(settings.background)) problems.push(`"background": "${settings.background}" is not a color like #F4F4F5`);
  for (const p of settings.pictures ?? []) if (p.layout && !LAYOUTS.includes(p.layout)) problems.push(`"layout": "${p.layout}" is not one of ${LAYOUTS.join(", ")}`);
  for (const code of [settings.source, ...(settings.languages ?? [])]) if (!languageOf(code ?? "")) problems.push(`"${code}" is not a language either store has (run "app-store-screenshots languages")`);
  for (const id of settings.extra ?? []) if (!SLOTS.some((s) => s.id === id)) problems.push(`"extra": "${id}" is not one of ${SLOTS.filter((s) => !s.required).map((s) => s.id).join(", ")}`);
  if (problems.length) return stop([`${file} needs a correction:`, ...problems.map((p) => `  - ${p}`)].join("\n"));
  // Codes are taken in any spelling a store or an AI writes ("de-DE", "pt_BR") and kept as one.
  const id = (code: string) => languageOf(code)!.id, words = (w: Record<string, string> | undefined) => w && Object.fromEntries(Object.entries(w).map(([k, v]) => [languageOf(k)?.id ?? k, v]));
  settings.source = id(settings.source); settings.languages = [...new Set((settings.languages?.length ? settings.languages : [settings.source]).map(id))];
  settings.pictures = settings.pictures.map((p) => ({ ...p, caption: words(p.caption) ?? {}, sub: words(p.sub) }));
  if (settings.feature) settings.feature = { caption: words(settings.feature.caption) ?? {} };
  const raws = readScreens(resolve(dir, settings.screens ?? "screenshots")), known = new Set(raws.map((r) => r.screen)), lost = settings.pictures.filter((p) => !known.has(p.screen));
  if (lost.length) return stop(`No screenshot is called ${lost.map((p) => `"${p.screen}"`).join(", ")}. There are: ${inOrder(raws.map((r) => r.screen)).join(", ")}. Take a picture without a screenshot out of "pictures" in ${file}.`);
  const icon = settings.icon ? resolve(dir, settings.icon) : undefined;
  if (icon && !existsSync(icon)) return stop(`The icon ${settings.icon} is not there.`);
  return { settings, dir, raws, icon };
}

const keyFile = (dir: string) => join(dir, "store-pictures.key");
async function mark(dir: string, app: string, given?: string): Promise<{ mark?: string; note: string }> {
  const key = given ?? process.env.STORE_PICTURES_KEY ?? (existsSync(keyFile(dir)) ? readFileSync(keyFile(dir), "utf8").trim() : "");
  if (!key) return { mark: MARK, note: `These carry a preview mark. "app-store-screenshots buy" takes it off: $19 once for this app, every language, every size and every later version.` };
  const found = await opens(key, app);
  if (!found) return { mark: MARK, note: `The key is not a valid one, so these carry a preview mark. The key is in the email that came after paying.` };
  if (!found.ok) return { mark: MARK, note: `The key was bought for an app of another name than "${app}", so these carry a preview mark. Was the app renamed? Reply to the email the key came in.` };
  return { note: `Paid (order ${found.key.id}): no mark.` };
}

/** Pictures nobody has written a headline for in any language. */
const bare = (settings: Settings) => { const none = settings.pictures.filter((p) => !Object.values(p.caption).some((c) => c.trim())).map((p) => p.screen); return none.length ? ["", `No words are written yet for ${none.length === settings.pictures.length ? "any picture" : none.join(", ")}: these stand without a headline.`] : []; };

/** Where the words are in one language and the app under them in another, because there are no screenshots in that language. */
function foreign(project: Project, jobs: Job<RawFile>[]): string[] {
  const by = new Map<string, string[]>();
  for (const job of jobs) if (borrowed(project, job)) { const name = job.kind === "pictures" ? `${job.plan.slot.store === "app-store" ? "App Store" : "Google Play"}, ${job.plan.slot.name}` : `Google Play, ${FEATURE.name}`; by.set(name, [...(by.get(name) ?? []), job.language.id]); }
  return by.size ? ["", "The app itself is in another language than the words on these. Screenshots in that language, in a folder of its name, take their place:", ...[...by].map(([size, ids]) => `  ${size}: ${ids.join(", ")}`)] : [];
}

/** Languages whose words had to be set small, so whoever writes them can shorten them. */
async function tight(project: Project, jobs: Job<RawFile>[]): Promise<string[]> {
  const notes: string[] = [], seen = new Set<string>();
  for (const job of jobs) {
    if (job.kind !== "pictures" || seen.has(job.language.id)) continue;
    seen.add(job.language.id);
    const loaded = new Map(await Promise.all(job.files.map(async (f) => [f.raw.path, await shotAt(f.raw.path)] as const))), plan = await planSet(host, setInput(project, job, (r) => loaded.get(r.path)!));
    const sizes = plan.pictures.map((p) => p.head.setting.size).filter(Boolean), usual = Math.max(...sizes);
    plan.pictures.forEach((p, i) => {
      if (p.head.lines.length > 3 || (p.head.lines.length && p.head.setting.size < usual * 0.8)) notes.push(`  ${job.language.id}, picture ${i + 1}: "${job.files[i].caption}" is long for its place (${p.head.lines.length} lines, ${Math.round((p.head.setting.size / usual) * 100)}% of the size of the others). Shorter words would stand larger.`);
    });
  }
  return notes;
}

/** Takes the pictures and the icon of an app's store page into the project: what a set starts from when nobody kept the raw screenshots. */
async function fromStore(pasted: string, dir: string, force?: boolean): Promise<{ listing: Listing; icon?: string }> {
  const link = linkOf(pasted) ?? stop(`"${pasted}" is not a link to an app in the App Store or on Google Play.`), where = link.store === "app-store" ? "App Store" : "Google Play";
  if (!force && existsSync(dir) && walk(dir, raw).length) return stop(`There are pictures in ${dir} already. Name another folder with --screens, or leave out --from to use them.`);
  const listing = (await readListing(link)) ?? stop(`${where} shows no such app in its ${link.country.toUpperCase()} store. Paste the whole link from a browser.`);
  if (!listing.pictures.length) return stop(`The ${where} page of ${listing.name} has no pictures.`);
  const get = (address: string) => twice(async () => { const res = await fetch(address, { signal: AbortSignal.timeout(60_000) }); return res.ok ? { bytes: Buffer.from(await res.arrayBuffer()), ending: /jpe?g/.test(res.headers.get("content-type") ?? "") ? "jpg" : /webp/.test(res.headers.get("content-type") ?? "") ? "webp" : "png" } : stop(`${where} answered ${res.status} for a picture.`); });
  const count = new Map<string, number>(), places = listing.pictures.map((p) => { const n = (count.get(p.device) ?? 0) + 1; count.set(p.device, n); return join(dir, p.device, String(n).padStart(2, "0")); });
  const files = await Promise.all(listing.pictures.map((p) => get(sized(p.base, "original"))));
  files.forEach((f, i) => { mkdirSync(dirname(places[i]), { recursive: true }); writeFileSync(`${places[i]}.${f.ending}`, f.bytes); });
  if (!listing.icon) return { listing };
  const picture = await get(listing.icon), icon = `store-icon.${picture.ending}`;
  writeFileSync(icon, picture.bytes); return { listing, icon };
}

async function init(args: string[]) {
  const { values } = parseArgs({ args, options: { from: { type: "string" }, screens: { type: "string" }, app: { type: "string" }, icon: { type: "string" }, languages: { type: "string" }, source: { type: "string" }, color: { type: "string" }, style: { type: "string" }, file: { type: "string" }, force: { type: "boolean" } } });
  const file = values.file ?? FILE;
  if (existsSync(file) && !values.force) stop(`${file} is already here. Change it by hand, or start over with --force.`);
  const screens = values.screens ?? (values.from ? "store-page" : ["screenshots", "screens", "raw", "raw-screens"].find((d) => existsSync(d)) ?? "screenshots"), store = values.from ? await fromStore(values.from, screens, values.force) : undefined, raws = readScreens(screens);
  if (store) { values.app ??= store.listing.name; values.icon ??= store.icon; }
  if (!raws.length) stop(`No screenshots in ${screens}. Raw PNG or JPEG screenshots from a phone, simulator or emulator go there.`);
  const names = inOrder(raws.map((r) => r.screen)), color = values.color ?? (await colorOf(values.icon ? [values.icon] : raws.slice(0, 6).map((r) => r.path))) ?? "#1f2937";
  const source = languageOf(values.source ?? "en-US")?.id ?? stop(`"${values.source}" is not a language either store has.`);
  const preset = PRESETS.find((p) => p.id === values.languages), languages = [...new Set([source, ...(preset ? preset.languages : (values.languages ?? "").split(",").filter(Boolean).map((c) => languageOf(c)?.id ?? stop(`"${c}" is not a language either store has.`)))])];
  const settings: Settings = { app: values.app ?? "", ...(store ? { from: saysLink(store.listing) } : {}), source, languages, screens, style: values.style ?? "clear", color, ...(values.icon ? { icon: values.icon } : {}), folders: "fastlane", pictures: names.slice(0, 10).map((screen) => ({ screen, caption: { [source]: "" } })) };
  if (slotsOf(settings, raws).some((p) => p.slot.store === "google-play")) settings.feature = { caption: { [source]: "" } };
  writeFileSync(file, `${JSON.stringify(settings, null, 2)}\n`);
  if (store) say(`Took ${store.listing.pictures.length} pictures${store.icon ? " and the icon" : ""} from the store page of ${store.listing.name}, by ${store.listing.maker}, into ${screens}. The page describes the app so: "${store.listing.description.replace(/\s+/g, " ").slice(0, 280)}"`,
    `Look at each one first. Delete those that already carry a headline or a drawn device, and take their names out of "pictures" in ${file}. Give a tablet's picture of a screen the name of the phone's.`, "");
  say(`Read ${raws.length} screenshots in ${screens}:`, ...names.map((n) => `  ${n}: ${[...new Set(raws.filter((r) => r.screen === n).map((r) => `${r.device}${r.language ? ` ${r.language}` : ""} ${r.width}x${r.height}`))].slice(0, 6).join(", ")}`),
    names.length > 10 ? `The App Store takes 10 pictures and Google Play 8: the first 10 are in ${file}, choose which.` : "", `Color ${color}, ${values.color ? "as given" : values.icon ? "read from the icon" : "guessed from the screenshots: put the app's own brand color there"}. Wrote ${file}.`, "", "Next:",
    `  1. Look at the screenshots and write in ${file}: "app", and for each picture a caption in "${source}" and in every language of "languages" (2 to 6 words, the benefit, *stars* around the words to color).`,
    `  2. app-store-screenshots preview --styles   (one sheet with all six looks; choose "style")`, `  3. app-store-screenshots preview            (the set in every size; with --all in every language)`, `  4. app-store-screenshots make               (all files, checked against both stores)`);
}

const LIMIT = { styles: 5 };
async function preview(args: string[]) {
  const { values } = parseArgs({ args, options: { file: { type: "string" }, out: { type: "string" }, styles: { type: "boolean" }, style: { type: "string" }, languages: { type: "string" }, all: { type: "boolean" }, size: { type: "string" }, height: { type: "string" } } });
  const { settings, dir, raws, icon } = load(values.file ?? FILE), out = resolve(values.out ?? join(dir, "store-pictures-preview")), height = Number(values.height) || undefined;
  if (values.style) { if (!STYLES.some((s) => s.id === values.style)) stop(`"${values.style}" is not one of ${STYLES.map((s) => s.id).join(", ")}`); settings.style = values.style; }
  mkdirSync(out, { recursive: true });
  // Sheets of an earlier look at the set would be taken for this one.
  const sheets = new RegExp(`^(${values.styles ? "styles" : [...SLOTS.map((s) => s.id), FEATURE.folder].join("|")})(-\\d+)?\\.png$`);
  for (const name of readdirSync(out)) if (sheets.test(name)) rmSync(join(out, name));
  const wanted = values.languages ? values.languages.split(",").map((c) => languageOf(c)?.id ?? stop(`"${c}" is not a language either store has.`)) : values.all ? settings.languages : [settings.source];
  const { jobs, missing, plans } = jobsOf({ ...settings, languages: wanted }, raws), written: string[] = [], save = (name: string, bytes: Buffer) => { const path = join(out, name); writeFileSync(path, bytes); written.push(path); };
  if (!plans.length) stop("None of these screenshots fits a size the stores ask for.");
  if (values.size && !plans.some((p) => p.slot.id === values.size)) stop(`--size "${values.size}" is not one of this set's: ${plans.map((p) => p.slot.id).join(", ")}.`);
  if (values.styles) {
    const job = jobs.find((j): j is SetJob<RawFile> => j.kind === "pictures")!, some = { ...job, files: job.files.slice(0, LIMIT.styles) };
    for (const [i, three] of [STYLES.slice(0, 3), STYLES.slice(3)].entries()) save(`styles-${i + 1}.png`, await sheet(three.map((s) => ({ label: `${s.id}: ${s.about}`, project: { ...settings, style: s.id }, job: some })), { mark: MARK, height: height ?? 460 }));
  } else for (const plan of [...plans.filter((p) => !values.size || p.slot.id === values.size), null]) {
    const mine = jobs.filter((j) => (plan ? j.kind === "pictures" && j.plan === plan : j.kind === "feature" && !values.size));
    for (let i = 0; i < mine.length; i += plan ? 3 : 6) { const some = mine.slice(i, i + (plan ? 3 : 6)); save(`${plan ? plan.slot.id : FEATURE.folder}${mine.length > (plan ? 3 : 6) ? `-${i / (plan ? 3 : 6) + 1}` : ""}.png`, await sheet(some.map((job) => ({ label: `${plan ? plan.slot.name : FEATURE.name}, ${job.language.name}`, project: settings, job })), { mark: MARK, icon, height })); }
  }
  const notes = await tight(settings, jobs), unseen = settings.languages.length - wanted.length;
  say("Look at these:", ...written.map((p) => `  ${relative(process.cwd(), p)}`), ...(unseen > 0 && !values.languages && !values.styles ? [`They are in ${languageOf(settings.source)!.name}. The other ${unseen === 1 ? "language" : `${unseen} languages`}: app-store-screenshots preview --all`] : []), ...bare(settings), ...(missing.length ? ["", "No words yet:", ...words(missing)] : []), ...(notes.length ? ["", "Long words:", ...notes] : []));
}
const words = (missing: { language: string; what: string }[]) => { const by = new Map<string, string[]>(); for (const m of missing) by.set(m.language, [...(by.get(m.language) ?? []), m.what]); return [...by].map(([l, s]) => `  ${l}: ${s.join(", ")}`); };

interface Work { settings: Settings; jobs: Job<RawFile>[]; out: string; mark?: string; jpeg: boolean; icon?: string }
async function make(args: string[]) {
  const { values } = parseArgs({ args, options: { file: { type: "string" }, out: { type: "string" }, jpeg: { type: "boolean" }, folders: { type: "string" }, key: { type: "string" }, "allow-missing": { type: "boolean" } } });
  const { settings, dir, raws, icon } = load(values.file ?? FILE), folders = (values.folders ?? settings.folders ?? "fastlane") as Folders, out = resolve(values.out ?? dir);
  if (folders !== "plain" && folders !== "fastlane") stop(`--folders is "fastlane" or "plain".`);
  const { jobs, missing } = jobsOf(settings, raws, folders, values.jpeg ? "jpg" : "png");
  if (missing.length && !values["allow-missing"]) stop(["Words are missing, so nothing was made:", ...words(missing), `Write them in ${values.file ?? FILE}, or run again with --allow-missing to use the ${settings.source} words there.`].join("\n"));
  const paid = await mark(dir, settings.app, values.key), started = Date.now(), total = countFiles(jobs);
  const threads = Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2), Math.ceil(total / 12)));
  say(`Making ${total} pictures: ${[...new Set(jobs.map((j) => (j.kind === "pictures" ? j.plan.slot.name : FEATURE.name)))].join(", ")}, in ${settings.languages.length} ${settings.languages.length === 1 ? "language" : "languages"}.`);
  // The first language is drawn here, so the fonts it needs are in the folder before the others start.
  const judged: Judged[] = [], findings: Finding[] = [];
  const keep = (facts: ReturnType<typeof checkFile>) => { if (facts.judged) judged.push(facts.judged); findings.push(...facts.findings); };
  await Promise.all(Array.from({ length: threads }, (_, t) => new Promise<void>((done, fail) => {
    const work: Work = { settings, jobs: jobs.filter((_, i) => i % threads === t), out, mark: paid.mark, jpeg: Boolean(values.jpeg), icon };
    const worker = new Worker(fileURLToPath(import.meta.url), { workerData: work });
    worker.on("message", (m: { path: string; facts: ReturnType<typeof checkFile> }) => keep(m.facts)); worker.on("error", fail); worker.on("exit", (code) => (code ? fail(new Error(`stopped with ${code}`)) : done()));
  })));
  if (jobs.some((j) => j.kind === "pictures" && j.plan.slot.store === "google-play")) { const path = join(out, folders === "fastlane" ? "fastlane/metadata/android/alt-texts.csv" : "Google Play/alt texts.csv"); mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, altTexts(jobs)); }
  findings.push(...checkGroups(judged));
  const notes = await tight(settings, jobs);
  say(`Wrote ${judged.length} files to ${relative(process.cwd(), out) || "."} in ${Math.round((Date.now() - started) / 1000)} s.`, ...report(judged, findings), ...bare(settings), ...foreign(settings, jobs), ...(notes.length ? ["", "Long words:", ...notes] : []), "", paid.note);
  if (findings.some((f) => f.level === "refused")) process.exitCode = 1;
}
function report(judged: Judged[], findings: Finding[]): string[] {
  const refused = findings.filter((f) => f.level === "refused"), advice = findings.filter((f) => f.level === "advice"), by = new Map<string, number>();
  for (const f of judged) { const k = `${f.store === "app-store" ? "App Store" : "Google Play"}, ${f.name}, ${f.width} x ${f.height}`; by.set(k, (by.get(k) ?? 0) + 1); }
  const list = (some: Finding[]) => { const what = new Map<string, string[]>(); for (const f of some) what.set(f.what, [...(what.get(f.what) ?? []), f.path]); return [...what].map(([w, paths]) => `  - ${w}: ${paths.slice(0, 3).join(", ")}${paths.length > 3 ? ` and ${paths.length - 3} more` : ""}`); };
  return [...[...by].map(([k, n]) => `  ${k}: ${n}`), refused.length ? `The stores would refuse ${refused.length}:` : "Checked against both stores' rules: every file is one they take.", ...list(refused), ...(advice.length ? ["Worth knowing:", ...list(advice)] : [])];
}
async function worker() {
  const { settings, jobs, out, mark, jpeg, icon } = workerData as Work;
  for (const job of jobs) await drawJob(settings, job, { mark, jpeg, icon }, (path, bytes) => { const full = join(out, path); mkdirSync(dirname(full), { recursive: true }); writeFileSync(full, bytes); parentPort!.postMessage({ path, facts: checkFile(path, bytes) }); });
}

/** What a set was made from (its raw screenshots, its previews, the source folder of a download) lies beside its pictures and is not judged with them. */
function rawOf(dir: string): string[] {
  if (existsSync(join(dir, "source", FILE))) return [join(dir, "source") + sep];
  if (!existsSync(join(dir, FILE))) return [];
  const { screens = "screenshots", icon } = JSON.parse(readFileSync(join(dir, FILE), "utf8")) as Partial<Settings>;
  return [join(dir, screens) + sep, join(dir, "store-pictures-preview") + sep, ...(icon ? [join(dir, icon)] : [])];
}
function check(args: string[]) {
  const { positionals } = parseArgs({ args, allowPositionals: true, options: {} }), dir = resolve(positionals[0] ?? (existsSync("fastlane") ? "fastlane" : "."));
  if (!existsSync(dir)) stop(`There is no folder ${dir}.`);
  const root = basename(dir) === "fastlane" ? dirname(dir) : dir, files = statSync(dir).isDirectory() ? walk(dir).filter((f) => !rawOf(dir).some((d) => f.startsWith(d))) : [dir], judged: Judged[] = [], findings: Finding[] = [];
  if (!files.length) stop(`No PNG or JPEG files in ${dir}.`);
  for (const path of files) { const facts = checkFile(relative(root, path) || basename(path), readFileSync(path)); if (facts.judged) judged.push(facts.judged); findings.push(...facts.findings); }
  findings.push(...checkGroups(judged));
  say(`${files.length} pictures in ${relative(process.cwd(), dir) || "."}:`, ...report(judged, findings));
  if (findings.some((f) => f.level === "refused")) process.exitCode = 1;
}

const show = (url: string) => { try { const [cmd, ...rest] = process.platform === "darwin" ? ["open", url] : process.platform === "win32" ? ["cmd", "/c", "start", "", url.replace(/&/g, "^&")] : ["xdg-open", url]; spawn(cmd, rest, { stdio: "ignore", detached: true }).on("error", () => undefined).unref(); } catch { /* the address is printed */ } };
async function buy(args: string[]) {
  const { values } = parseArgs({ args, options: { file: { type: "string" }, plan: { type: "string" }, order: { type: "string" }, wait: { type: "string" }, "no-wait": { type: "boolean" }, "no-open": { type: "boolean" } } });
  const { settings, dir } = load(values.file ?? FILE), plan = values.plan ?? "app";
  if (plan !== "app" && plan !== "all") stop(`--plan is "app" ($19 once, this app) or "all" ($49 once, every app of yours).`);
  let order = values.order;
  if (!order) {
    const res = await fetch(`${SITE}/api/store-pictures/checkout`, { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": "app-store-screenshots" }, body: JSON.stringify({ plan, app: await appPrint(settings.app), from: "cli" }) }), body = (await res.json().catch(() => ({}))) as { url?: string; order?: string; error?: string };
    if (!res.ok || !body.url || !body.order) return stop(`The checkout did not open (${body.error ?? res.status}). It can also be paid at ${PAGE}.`);
    order = body.order;
    say(`Pay here, once, with a card, Apple Pay or Google Pay (Stripe):`, "", `  ${body.url}`, "", `A person has to do this step. The key then comes here by itself, and by email.`);
    if (!values["no-open"]) show(body.url);
    if (values["no-wait"]) return say(`After paying: app-store-screenshots buy --order ${order}`);
  }
  for (const until = Date.now() + (Number(values.wait) || 1800) * 1000; Date.now() < until; await new Promise((r) => setTimeout(r, 4000))) {
    const body = (await fetch(`${SITE}/api/store-pictures/order?session_id=${encodeURIComponent(order!)}`, { headers: { "User-Agent": "app-store-screenshots" } }).then((r) => r.json()).catch(() => null)) as { state?: string; key?: string } | null;
    if (body?.state === "paid" && body.key) { writeFileSync(keyFile(dir), `${body.key}\n`); return say(`Paid, thank you. The key is in ${relative(process.cwd(), keyFile(dir))}: run "app-store-screenshots make" for the set without the mark.`); }
    if (body?.state === "unknown") stop("There is no such order.");
  }
  stop(`Not paid yet. When it is: app-store-screenshots buy --order ${order}`);
}
async function key(args: string[]) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { file: { type: "string" } } }), { settings, dir } = load(values.file ?? FILE), found = await opens(positionals[0], settings.app);
  if (!found) return stop("That is not a valid key. It starts with SP1 and is in the email that came after paying.");
  if (!found.ok) return stop(`That key was bought for an app of another name than "${settings.app}".`);
  writeFileSync(keyFile(dir), `${positionals[0].trim()}\n`); say(`The key fits. Run "app-store-screenshots make".`);
}

function skill(args: string[]) {
  const { values } = parseArgs({ args, options: { to: { type: "string" } } }), from = join(HERE, "..", "skills", "app-store-screenshots"), to = resolve(values.to ?? ".claude/skills", "app-store-screenshots");
  cpSync(from, to, { recursive: true }); say(`Your AI coder now knows how to make store pictures here: ${relative(process.cwd(), to)}`);
}

const HERE = dirname(fileURLToPath(import.meta.url));
/** What a command says of the others, in the words of whoever has tools and no shell. */
const TOOL: Record<string, string> = { init: "start", preview: "look", make: "make", check: "check", buy: "buy", key: "unlock" };
const asTools = (text: string) => text.replace(/app-store-screenshots buy --order (\S+)/g, 'the tool "unlock" with order $1').replace(/"?app-store-screenshots (init|preview|make|check|buy|key)\b( --all| --styles)?"?/g, (_, c: string, more?: string) => `the tool "${TOOL[c]}"${more === " --all" ? " with all_languages" : more ? " with styles" : ""}`).replace(/\. the tool/g, ". The tool");
/** Runs one command in its project's folder and answers with what it would have printed. */
async function inFolder(folder: unknown, command: (args: string[]) => unknown, args: string[]): Promise<Answer> {
  const said: string[] = [], before = process.cwd(), print = out;
  out = (text) => said.push(text); process.exitCode = 0; forget();
  try { process.chdir(resolve(String(folder ?? "."))); await command(args); return { text: asTools(said.join("\n")), failed: process.exitCode === 1 }; }
  catch (error) { return { text: asTools([...said, error instanceof Error ? error.message : String(error)].join("\n")), failed: true }; }
  finally { process.chdir(before); out = print; process.exitCode = 0; }
}
async function mcp() {
  const text = (description: string) => ({ type: "string", description }), yes = (description: string) => ({ type: "boolean", description });
  const folder = { folder: text(`Absolute path of the folder with ${FILE}, usually the app's project folder`) }, flag = (name: string, value: unknown) => (value === true ? [`--${name}`] : typeof value === "string" && value ? [`--${name}`, value] : []);
  const guide = guideFrom(join(HERE, "..", "skills", "app-store-screenshots", "SKILL.md")), { version } = JSON.parse(readFileSync(join(HERE, "..", "package.json"), "utf8")) as { version: string };
  const tools: Tool[] = [
    { name: "start", title: "Start a set of store pictures", description: "Reads a folder of raw app screenshots (PNG, JPEG or WebP from a simulator, emulator or device) and writes store-pictures.json, the file that holds the look, the color and the words of an app's App Store and Google Play pictures. Answers with how to write the words. Nothing is uploaded. For an app that is already in a store and whose raw screenshots are not at hand, give its link as from_store instead of screens and app.", required: ["folder"],
      input: { ...folder, screens: text("Folder with the raw screenshots, absolute or inside the project folder"), app: text("The app's name"), from_store: text("The app's App Store or Google Play link: takes the pictures, the name and the icon from that page"), icon: text("Path of the app's icon"), languages: text("Store languages, for example \"de,ja,ar\", or one of: ten, europe, asia, app-store, all"), color: text("The app's brand color as #RRGGBB"), start_over: yes("Replace a store-pictures.json that is already there") },
      run: async (a) => { const r = await inFolder(a.folder, init, [...flag("from", a.from_store), ...flag("screens", a.screens), ...flag("app", a.app), ...flag("icon", a.icon), ...flag("languages", a.languages), ...flag("color", a.color), ...flag("force", a.start_over)]); return r.failed ? r : { text: `${r.text}\n\n${guide}` }; } },
    { name: "look", title: "Look at the pictures", description: "Draws the set of store-pictures.json and answers with the pictures themselves, so you can judge them: whether the headline can be read at thumbnail size, whether it fits the screen under it, line breaks, anything private on a screen. Names headlines that are too long. Call it after every change of the words or the look.", readOnly: true, required: ["folder"],
      input: { ...folder, styles: yes("Show the first pictures in all six looks, to choose \"style\""), all_languages: yes("Every language of the set, not only the first"), languages: text("Only these languages, for example \"de,ar\""), size: text("Only this size, for example iphone-69, ipad-13, mac, phone") },
      run: async (a) => { const r = await inFolder(a.folder, preview, [...flag("styles", a.styles), ...flag("all", a.all_languages), ...flag("languages", a.languages), ...flag("size", a.size)]), dir = resolve(String(a.folder ?? "."), "store-pictures-preview"); if (r.failed) return r;
        const files = r.text.split("\n").map((l) => l.trim()).filter((l) => l.endsWith(".png")).map((l) => join(dir, basename(l))); return { text: files.length > 6 ? `${r.text}\n\nThe first 6 sheets are here. The others are in ${dir}, or name languages or a size.` : r.text, pictures: await Promise.all(files.slice(0, 6).map(smaller)) }; } },
    { name: "make", title: "Make every file", description: "Draws every picture of the set in every size and language, checks each file against both stores' rules and writes them into fastlane's folders (or plain ones). Without a key the pictures carry a preview mark.", required: ["folder"],
      input: { ...folder, plain_folders: yes("Folders for uploading by hand instead of fastlane's"), jpeg: yes("JPEG instead of PNG"), allow_missing_words: yes("Use the first language's words where a translation is missing") },
      run: (a) => inFolder(a.folder, make, [...(a.plain_folders === true ? ["--folders", "plain"] : []), ...flag("jpeg", a.jpeg), ...flag("allow-missing", a.allow_missing_words)]) },
    { name: "check", title: "Check store pictures", description: "Judges any App Store and Google Play pictures, made with whatever tool, by both stores' rules: size, transparency, file type, weight, how many. Free. Use it when a store refused somebody's screenshots.", readOnly: true, required: ["folder"], input: { folder: text("Absolute path of the folder with the pictures") }, run: (a) => inFolder(a.folder, check, ["."]) },
    { name: "buy", title: "Take the preview mark off", description: "Answers with a Stripe page where a person pays once: $19 for one app, or $49 for all their apps, with every size, language and later version. Only when they have seen the set and want it. Give them the address; never pay for them.", required: ["folder"], input: { ...folder, all_apps: yes("The $49 plan for every app of theirs") }, run: (a) => inFolder(a.folder, buy, ["--no-wait", "--no-open", ...(a.all_apps === true ? ["--plan", "all"] : [])]) },
    { name: "unlock", title: "Use a key", description: "After the payment: fetches the key of the order that `buy` named, or takes the key from the buyer's email. Then call make again.", required: ["folder"], input: { ...folder, order: text("The order that buy named"), key: text("The key from the email, starting with SP1") }, run: async (a) => a.key || a.order ? inFolder(a.folder, a.key ? key : buy, a.key ? [String(a.key)] : ["--order", String(a.order), "--wait", "40"]) : { text: "Give the order that buy named, or the key from the email.", failed: true } },
  ];
  await serve(tools, { version, instructions: "Turns raw app screenshots into the finished App Store and Google Play pictures, in every size and language. Go: start, write the words into store-pictures.json, look (styles first, then the set), improve, make. You write the headlines and judge the pictures; show the person the result. Everything is free with a preview mark; taking it off costs $19 once per app, which the person decides after seeing the set. The screenshots stay on this computer." });
}

const help = () => say(
  "App Store and Google Play pictures from raw screenshots, in every size and language, checked against both stores' rules.",
  "The screenshots never leave this computer.", "",
  "  init      --screens <folder> --app <name> [--icon <file>] [--languages de,ja,ar | ten | europe | asia | app-store | all]",
  `            reads the raw screenshots and writes ${FILE}`, "            --from <App Store or Google Play link>   takes the screenshots, name and icon from the app's own store page",
  "  preview   [--styles] [--style <id>] [--size <id>] [--languages de,ar | --all]   sheets to look at",
  "  make      [--jpeg] [--folders plain]   every file, in fastlane's folders, checked", "  check     [folder]   judges any store pictures by both stores' rules, free",
  "  buy       [--plan all]   takes the preview mark off: $19 once per app", "  key       <key>      uses the key from the email",
  "  styles, languages, sizes   what there is", "  skill     teaches the AI coder in this folder to do all of this", "  mcp       the same for an AI that uses MCP servers", "", PAGE);

const COMMANDS: Record<string, (args: string[]) => unknown> = {
  init, preview, make, check, buy, key, skill, help, mcp,
  styles: () => say(...STYLES.map((s) => `${s.id.padEnd(7)} ${s.about}`)),
  languages: () => say(...LANGUAGES.map((l) => `${l.id.padEnd(8)} ${l.name.padEnd(26)} App Store ${(l.appStore ?? "no").padEnd(8)} Google Play ${l.play ?? "no"}`)),
  sizes: () => say(...SLOTS.map((s) => `${s.id.padEnd(10)} ${(s.store === "app-store" ? "App Store" : "Google Play").padEnd(12)} ${s.name.padEnd(26)} ${s.id === "mac" ? `${s.h} x ${s.w}` : `${s.w} x ${s.h}`}${s.required ? "" : "   only when named in \"extra\""}`), `${FEATURE.id.padEnd(10)} Google Play  ${FEATURE.name.padEnd(26)} ${FEATURE.w} x ${FEATURE.h}`),
};
if (!isMainThread) await worker();
else {
  const [name = "help", ...args] = process.argv.slice(2), command = COMMANDS[name.replace(/^--?/, "")];
  try { if (!command) stop(`There is no "${name}". Run "app-store-screenshots help".`); await (args.some((a) => a === "--help" || a === "-h") ? help() : command(args)); }
  catch (error) { console.error(error instanceof Stop || (error as { code?: string }).code?.startsWith("ERR_PARSE_ARGS") ? (error as Error).message : error); process.exitCode = 1; }
}
