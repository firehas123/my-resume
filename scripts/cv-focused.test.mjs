// src/data/cv-focused.json may only pick real things: skills that are in
// profile.json, and projects that are on the site with an English summary.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const profile = read("src/data/profile.json");
const overrides = read("src/data/overrides.json");
const projects = read("src/data/projects.json");
const focused = read("src/data/cv-focused.json");
const en = (value) => (value && typeof value === "object" && "en" in value ? value.en : value);

test("every skill in the focused CVs is in profile.json", () => {
  const known = new Set([...profile.skills.map((s) => en(s.name)), ...profile.experience.flatMap((j) => j.stack ?? [])]);
  for (const kind of ["university", "industry"]) {
    for (const group of focused[kind].skills) {
      for (const entry of group.names) {
        const name = typeof entry === "string" ? entry : entry.name;
        assert.ok(known.has(name), `${kind}: "${name}" is not in profile.json`);
      }
    }
  }
});

test("every project in the focused CVs is on the site and has a summary", () => {
  for (const kind of ["university", "industry"]) {
    for (const { repo } of focused[kind].projects) {
      assert.ok(projects.some((p) => p.name === repo), `${kind}: ${repo} is not in projects.json`);
      assert.ok(en(overrides[repo]?.summary), `${kind}: ${repo} has no summary in overrides.json`);
      // The site's own repo is hidden from the project list (it is the site
      // itself), but the CVs may still name it; they link to GitHub.
      if (repo !== "my-resume") assert.notEqual(overrides[repo]?.hide, true, `${kind}: ${repo} is hidden`);
    }
  }
});

test("each focused CV has every section it lists", () => {
  const known = ["profile", "experience", "teaching", "research", "education", "projects", "skills", "certifications", "languages", "liveWork"];
  for (const kind of ["university", "industry"]) for (const key of focused[kind].order) assert.ok(known.includes(key), `${kind}: ${key}`);
  assert.equal(focused.university.order[0], "education");
  assert.equal(focused.industry.order.find((k) => k !== "profile"), "experience");
});

test("university CV lists FAU courses and progress without grades; industry CV has the degree line only", () => {
  const ed = focused.university.education;
  assert.equal(ed.progress, "80/120 ECTS");
  assert.equal(ed.courses.length, 11);
  for (const c of ed.courses) assert.doesNotMatch(c, /\d[.,]\d|\(\d\)|grade|note/i, `no grade in "${c}"`);
  assert.equal(focused.industry.education, undefined);
});
