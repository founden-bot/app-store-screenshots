// Puts the npm package together in the folder named: node build.mjs <folder>. esbuild is taken from where it is run.
import { cpSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), out = resolve(process.argv[2]), { build } = createRequire(join(process.cwd(), "x.js"))("esbuild");
mkdirSync(out, { recursive: true });
// In the public repository these stand beside this folder, not in it.
const find = (name) => [join(here, name), join(here, "..", name)].find(existsSync), { version } = JSON.parse(readFileSync(find("package.json"), "utf8"));
await build({ entryPoints: [join(here, "src/cli.ts")], outfile: join(out, "dist/cli.mjs"), bundle: true, format: "esm", platform: "node", target: "node20", external: ["@napi-rs/canvas"], logLevel: "warning", legalComments: "inline", banner: { js: `#!/usr/bin/env node\n/* SnapApp store pictures ${version}, https://snapapp.im/app-store-screenshots */` } });
for (const name of ["package.json", "README.md", "LICENSE.md", "skills"]) if (find(name)) cpSync(find(name), join(out, name), { recursive: true });
