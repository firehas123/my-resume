// Checks src/data/ai-projects.json: run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { aiProjectProblems, hostOf, linkProblems, looksPrivate } from "./lib/ai-projects.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => JSON.parse(readFileSync(join(ROOT, path), "utf8"));
const data = read("src/data/ai-projects.json");
const languages = read("src/i18n/languages.json").languages;

test("ai-projects.json has every text, link and screenshot, and no private address", () => {
  assert.deepEqual(aiProjectProblems(data, languages, (path) => existsSync(join(ROOT, path))), []);
});

test("the numbers carry the date they were counted", () => {
  assert.match(data.numbers.countedOn, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(Number.isInteger(data.numbers.tasks) && Number.isInteger(data.numbers.tests));
});

test("looksPrivate catches internal addresses", () => {
  assert.equal(looksPrivate("open https://box.tail1234.ts.net:8451"), true);
  assert.equal(looksPrivate("100.89.1.2"), true);
  assert.equal(looksPrivate("One private start page with a link"), false);
});

test("hostOf strips the scheme and the trailing slash", () => {
  assert.equal(hostOf("https://mhc-tools.vercel.app/"), "mhc-tools.vercel.app");
});

test("linkProblems accepts a real page and rejects login walls, errors and redirects", () => {
  const ok = { status: 200, finalUrl: "https://mhc-tools.vercel.app/en", html: "<title>MHC Tools</title>" };
  assert.deepEqual(linkProblems("https://mhc-tools.vercel.app", ok), []);
  assert.notDeepEqual(linkProblems("https://a.vercel.app", { ...ok, status: 401 }), []);
  assert.notDeepEqual(linkProblems("https://a.vercel.app", { ...ok, finalUrl: "https://vercel.com/login" }), []);
  assert.notDeepEqual(linkProblems("https://a.vercel.app", { ...ok, finalUrl: "https://a.vercel.app/", html: "<title>Sign in</title>" }), []);
  assert.notDeepEqual(linkProblems("https://a.vercel.app", { ...ok, finalUrl: "https://a.vercel.app/", html: '<title>A</title><input type="password">' }), []);
});
