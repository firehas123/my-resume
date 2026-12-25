// Checks src/data/project-media.json (written by `npm run capture`) and the
// card data in overrides.json: run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => JSON.parse(readFileSync(join(ROOT, path), "utf8"));
const media = read("src/data/project-media.json");
const projects = read("src/data/projects.json");
const overrides = read("src/data/overrides.json");
const languages = read("src/i18n/languages.json").languages; // codes, e.g. "en"
const en = read("messages/en.json");

const shown = projects.filter((repo) => overrides[repo.name]?.hide !== true).map((repo) => repo.name);
const entries = Object.entries(media).filter(([name]) => !name.startsWith("_"));
const CLIP_LIMIT = 600 * 1024; // budget per clip file
const TYPES = ["web", "desktop", "android", "console", "game", "data", "automation", "guide"];

/** Every file name (keys src, still, mp4, webm) inside an entry. */
function files(value) {
  if (Array.isArray(value)) return value.flatMap(files);
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, v]) => (typeof v === "string" && ["src", "still", "mp4", "webm"].includes(key) ? [v] : files(v)));
  }
  return [];
}

test("every media entry belongs to a shown repo and every file exists", () => {
  assert.deepEqual(entries.map(([name]) => name).filter((name) => !shown.includes(name)), []);
  const missing = entries.flatMap(([name, entry]) => files(entry).filter((f) => !existsSync(join(ROOT, "public", "projects", name, f))).map((f) => `${name}/${f}`));
  assert.deepEqual(missing, []);
});

test("clips stay within the size budget", () => {
  const big = entries.flatMap(([name, entry]) =>
    files(entry)
      .filter((f) => /\.(mp4|webm)$/.test(f) && statSync(join(ROOT, "public", "projects", name, f)).size > CLIP_LIMIT)
      .map((f) => `${name}/${f}`),
  );
  assert.deepEqual(big, []);
});

test("every shown project has a card type and a 'built' line in every language", () => {
  const problems = [];
  for (const name of shown) {
    const o = overrides[name] ?? {};
    if (!TYPES.includes(o.type)) problems.push(`${name}: type`);
    for (const code of languages) if (!o.built?.[code]) problems.push(`${name}: built.${code}`);
  }
  assert.deepEqual(problems, []);
});

test("every card type has a label", () => {
  assert.deepEqual(TYPES.filter((type) => !en.projects.types[type]), []);
});

test("the site itself and the keylogger demo stay hidden", () => {
  assert.equal(overrides["my-resume"]?.hide, true);
  assert.equal(overrides.keyLogger?.hide, true);
});
