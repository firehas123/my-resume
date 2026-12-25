// Checks src/data/project-diagrams.json and the layout maths: run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { diagramProblems, flowText, layoutDiagram } from "./lib/diagrams.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => JSON.parse(readFileSync(join(ROOT, path), "utf8"));
const { diagrams } = read("src/data/project-diagrams.json");
const projects = read("src/data/projects.json");
const overrides = read("src/data/overrides.json");
const languages = read("src/i18n/languages.json").languages;
const roles = Object.keys(read("messages/en.json").diagram.roles);

// The repos the site shows: public, not hidden.
const shown = projects.filter((repo) => overrides[repo.name]?.hide !== true).map((repo) => repo.name);

test("every project on the site has a diagram, and every diagram belongs to a synced repo", () => {
  assert.deepEqual(shown.filter((name) => !diagrams[name]), []);
  // Hidden repos may keep their diagram, so un-hiding them needs no new work.
  assert.deepEqual(Object.keys(diagrams).filter((name) => !projects.some((repo) => repo.name === name)), []);
});

test("every diagram is valid", () => {
  const problems = Object.entries(diagrams).flatMap(([name, diagram]) => diagramProblems(name, diagram, roles));
  assert.deepEqual(problems, []);
});

test("every role word is translated into every language", () => {
  for (const code of languages) {
    const translated = read(`messages/${code}.json`).diagram?.roles ?? {};
    assert.deepEqual(roles.filter((role) => !translated[role]), [], `messages/${code}.json`);
  }
});

const sample = { columns: [[{ id: "a", label: "A", role: "page" }], [{ id: "b", label: "B", role: "logic" }, { id: "c", label: "C", role: "files" }]], links: [["a", "b"], ["a", "c", "both"]] };
const size = { box: [100, 40], gap: [30, 10], pad: 5 };

test("layout: columns side by side, short columns centred", () => {
  const { width, height, boxes, lines } = layoutDiagram(sample, "row", size);
  assert.equal(width, 5 + 100 + 30 + 100 + 5);
  assert.equal(height, 5 + 40 + 10 + 40 + 5);
  assert.deepEqual(boxes.map((b) => [b.id, b.x, b.y]), [["a", 5, 30], ["b", 135, 5], ["c", 135, 55]]);
  assert.deepEqual(lines[0].start, [105, 50]);
  assert.equal(lines[1].startArrow && lines[1].endArrow, true);
});

test("layout: stacked on phones", () => {
  const { width, height, boxes } = layoutDiagram(sample, "column", size);
  assert.equal(width, 5 + 100 + 10 + 100 + 5);
  assert.equal(height, 5 + 40 + 30 + 40 + 5);
  assert.deepEqual(boxes.map((b) => [b.id, b.x, b.y]), [["a", 60, 5], ["b", 5, 75], ["c", 115, 75]]);
});

test("flowText reads the columns in order", () => {
  assert.equal(flowText(sample, (b) => b.label), "A → B, C");
});

test("diagram checks catch mistakes", () => {
  const bad = { columns: [[{ id: "a", label: "A", role: "nope" }], [{ id: "a", label: "x".repeat(19), role: "page" }]], links: [["a", "z"]] };
  assert.equal(diagramProblems("bad", bad, ["page"]).length, 4);
});
