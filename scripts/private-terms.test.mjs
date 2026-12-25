// Nothing from Hassan's private infrastructure may reach the public site:
// checks the texts (all languages), the data, the CV PDFs and, after
// `npm run build`, every built page. Job bullets are allowed (see the lib).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { allowedTexts, DIAGRAM_KEYS, findPrivateTerms, pageText } from "./lib/private-terms.mjs";

const root = new URL("..", import.meta.url).pathname;
const profile = JSON.parse(readFileSync(join(root, "src/data/profile.json"), "utf8"));
const allowed = allowedTexts(profile);

function files(dir, keep) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path, keep) : keep(path) ? [path] : [];
  });
}

function check(paths, read = (p) => readFileSync(p, "utf8")) {
  const found = [];
  for (const path of paths) {
    for (const hit of findPrivateTerms(read(path), allowed)) found.push(`${path.replace(root, "")}: ${hit}`);
  }
  assert.deepEqual(found, [], `private terms found:\n${found.join("\n")}`);
}

test("the checker finds the terms and lets job bullets through", () => {
  assert.ok(findPrivateTerms("see gkm.tail02df7c.ts.net:8451").length >= 2);
  assert.ok(findPrivateTerms("open https://x.tail02df7c.ts.net/").length >= 1);
  assert.ok(findPrivateTerms("runs on the GEEKOM").length === 1);
  assert.ok(findPrivateTerms("the Markets Lab and the news map").length === 2);
  // The architecture diagram's own node names are allowed.
  assert.deepEqual(findPrivateTerms("Task inbox, Watcher, Hub, Monitoring, Collectors, Private network, Desktop GPU PC, Headless computer"), []);
  assert.deepEqual(findPrivateTerms("on GitHub"), []);
  assert.ok(findPrivateTerms("my Grafana dashboards at home").length === 1);
  assert.deepEqual(findPrivateTerms("<li>Grafana</li> Docker, Grafana, Kibana"), []);
  assert.deepEqual(findPrivateTerms("protect my inbox from spam"), []);
  assert.ok(allowed.length > 0, "the Grafana job bullets are found");
  assert.deepEqual(findPrivateTerms(`<p>${allowed[0]}</p>`, allowed), []);
});

test("texts in all languages and the site data are clean", () => {
  check([
    ...files(join(root, "messages"), (p) => p.endsWith(".json")),
    ...files(join(root, "content"), (p) => p.endsWith(".md")),
    // projects.json is generated (npm run sync); fixes go in overrides.json.
    ...files(join(root, "src/data"), (p) => p.endsWith(".json")),
  ]);
});

test("the architecture diagram never mentions GitHub (all languages)", () => {
  const found = [];
  for (const path of files(join(root, "messages"), (p) => p.endsWith(".json"))) {
    const ai = JSON.parse(readFileSync(path, "utf8")).aiProjects ?? {};
    const text = JSON.stringify(DIAGRAM_KEYS.map((k) => ai[k]));
    if (/github/i.test(text)) found.push(path.replace(root, ""));
  }
  const component = readFileSync(join(root, "src/components/ai/ArchitectureDiagram.tsx"), "utf8");
  if (/github/i.test(component)) found.push("ArchitectureDiagram.tsx");
  assert.deepEqual(found, [], `GitHub in the diagram: ${found.join(", ")}`);
});

test("the CV PDFs are clean", (t) => {
  const pdfs = files(join(root, "public/files"), (p) => p.endsWith(".pdf"));
  try {
    execFileSync("pdftotext", ["-v"], { stdio: "ignore" });
  } catch {
    return t.skip("pdftotext is not installed");
  }
  check(pdfs, (p) => execFileSync("pdftotext", ["-layout", p, "-"], { encoding: "utf8" }));
});

test("built pages, sitemap and robots are clean", (t) => {
  const built = join(root, ".next/server/app");
  const pages = files(built, (p) => /\.(html|body|xml|txt)$/.test(p) && !p.endsWith(".rsc"));
  if (pages.length === 0) return t.skip("no build yet (run npm run build first)");
  check(pages, (p) => (p.endsWith(".html") ? pageText(readFileSync(p, "utf8")) : readFileSync(p, "utf8")));
});
