// Builds the two English CVs for a kind of job, from the same data as the site:
//
//   public/files/cv-university-en.pdf  for university jobs (HiWi, research
//                                       assistant): education first, teaching
//                                       high up, research interests, projects.
//   public/files/cv-industry-en.pdf    for industry jobs: experience first,
//                                       skills, projects; teaching as one line.
//
//   npm run cv   (runs scripts/build-cv.mjs, then this; also before every build)
//
// What goes in, and in which order, is in src/data/cv-focused.json. All texts
// come from src/data/profile.json (English), the project summaries from
// src/data/overrides.json and the project languages from src/data/projects.json.
// Nothing is written here by hand, so the CVs never say more than the site.
//
// Like the language CVs: Manrope with ligatures switched off and a text-layer
// check after writing (scripts/lib/pdf-text.mjs), so job portals read every
// word correctly; no phone number, no email unless cvShowEmail is true.
// ATS-friendly (Hassan, 25 Dec 2026): one column, real text, standard
// headings, no letter spacing (pdftotext would read "E D U C A T I O N"),
// no text smaller than 10 pt. The industry CV must fit on one page.

import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { Document, Font, Link, Page, StyleSheet, Text, View, renderToFile } from "@react-pdf/renderer";
import { localize } from "./lib/i18n.mjs";
import { NO_LIGATURES, assertPlainText } from "./lib/pdf-text.mjs";
import { colorOf, highlightPlan, markTerms } from "./lib/stack.mjs";

const h = React.createElement;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (path) => JSON.parse(readFileSync(join(ROOT, path), "utf8"));

const config = readJson("src/i18n/languages.json");
const profile = localize(readJson("src/data/profile.json"), "en", new Set(Object.keys(config.catalog)));
const overrides = localize(readJson("src/data/overrides.json"), "en", new Set(Object.keys(config.catalog)));
const projects = readJson("src/data/projects.json");
const focused = readJson("src/data/cv-focused.json");
const OUT_DIR = join(ROOT, "public", "files");

// Same address logic as scripts/build-cv.mjs.
const SITE_URL = (
  process.env.CV_SITE_URL ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://my-resume-pied-tau.vercel.app")
).replace(/\/$/, "");

const COLOR = { text: "#0a0a0c", muted: "#55555c", accent: "#076646", line: "#dcdce0" };

for (const weight of [400, 600, 700, 800]) {
  const file = (part) => join(ROOT, "node_modules", "@fontsource", "manrope", "files", `manrope-${part}-${weight}-normal.woff`);
  Font.register({ family: "Manrope", src: file("latin"), fontWeight: weight });
  Font.register({ family: "ManropeExt", src: file("latin-ext"), fontWeight: weight });
}
Font.registerHyphenationCallback((word) => [word]);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"];
/** "2024-12" -> "Dec 2024"; "2026" stays "2026"; null / "present" -> "present". */
function month(value) {
  if (!value || value === "present") return "present";
  const [year, m] = value.split("-");
  return m ? `${MONTHS[Number(m) - 1]} ${year}` : year;
}
const range = (start, end) => `${month(start)} – ${month(end)}`;
const plainUrl = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/** Every name a skill group may use: the skills and every job's stack in profile.json (see scripts/cv-focused.test.mjs). */
const knownSkillNames = () => new Set([...profile.skills.map((s) => s.name), ...profile.experience.flatMap((j) => j.stack ?? [])]);

// 10 pt is the smallest size anywhere (headings, dates, links included).
const s = StyleSheet.create({
  page: { fontFeatureSettings: NO_LIGATURES, fontFamily: ["Manrope", "ManropeExt"], fontSize: 10, lineHeight: 1.25, color: COLOR.text, paddingVertical: 22, paddingHorizontal: 32 },
  name: { fontSize: 20, lineHeight: 1.15, fontWeight: 800 },
  tagline: { fontSize: 11, fontWeight: 600, color: COLOR.accent, marginTop: 1 },
  contact: { flexDirection: "row", flexWrap: "wrap", marginTop: 3, color: COLOR.muted },
  separator: { color: COLOR.muted, marginHorizontal: 5 },
  link: { color: COLOR.muted, textDecoration: "none" },
  section: { marginTop: 5 },
  heading: { fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", color: COLOR.accent, paddingBottom: 1, marginBottom: 3, borderBottomWidth: 1, borderBottomColor: COLOR.line },
  entry: { marginBottom: 2.5 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  rowMain: { flex: 1, paddingRight: 10 },
  title: { fontWeight: 700 },
  meta: { color: COLOR.muted, fontWeight: 600, flexShrink: 0 },
  sub: { color: COLOR.muted },
  bullets: { marginTop: 1 },
  bullet: { flexDirection: "row" },
  dot: { width: 10, color: COLOR.accent },
  bulletText: { flex: 1 },
  mark: { fontWeight: 700 },
  strong: { fontWeight: 700 },
  muted: { color: COLOR.muted },
  line: { marginBottom: 1 },
});

/** A text with the first mention of each given stack term in bold and its group colour. */
const marked = (text, terms) =>
  terms.length ? markTerms(text, terms).map((piece, i) => (piece.mark ? h(Text, { key: i, style: [s.mark, { color: colorOf(piece.text, COLOR.accent) }] }, piece.text) : piece.text)) : text;

function Section(title, ...children) {
  return h(View, { style: s.section }, h(Text, { style: s.heading, minPresenceAhead: 40 }, title), ...children);
}

function Bullets(items, plan = []) {
  return h(
    View,
    { style: s.bullets },
    ...items.map((text, i) =>
      h(View, { key: i, style: s.bullet, wrap: false }, h(Text, { style: s.dot }, "•"), h(Text, { style: s.bulletText }, marked(text, plan[i] ?? []))),
    ),
  );
}

/** Title on the left, dates (or period) on the right, an optional grey line below. */
const Heading = (title, meta, sub) =>
  h(
    View,
    null,
    h(View, { style: s.row }, h(View, { style: s.rowMain }, h(Text, { style: s.title }, title)), h(Text, { style: s.meta }, meta)),
    sub ? h(Text, { style: s.sub }, sub) : null,
  );

/**
 * The bullets of a job for this CV. cv.jobBullets is null (all), a number (the
 * first n of every job) or an object by company: a number (first n) or a list
 * of positions (0 = first bullet), e.g. { "i2c": [0, 1, 3] }.
 */
function pickBullets(job, rule) {
  if (rule == null) return job.highlights;
  const pick = typeof rule === "number" ? rule : rule[job.company];
  if (pick == null) return job.highlights;
  if (Array.isArray(pick)) return pick.map((n) => job.highlights[n]).filter(Boolean);
  return job.highlights.slice(0, pick);
}

const languageLine = () => profile.languages.map((l) => (l.level ? `${l.name} ${l.level}` : l.name)).join("  ·  ");

function buildCv(kind) {
  const cv = focused[kind];
  const jobs = profile.experience.filter((job) => !job.cvLine);
  const teaching = profile.experience.find((job) => job.cvLine);

  const sections = {
    profile: () => Section("Profile", h(Text, null, profile.cvProfile)),

    // Each job with the bullets picked in cv.jobBullets (see pickBullets), the
    // city on the title line. Industry: the teaching entry as one short line.
    experience: () =>
      Section(
        "Experience",
        ...jobs.map((job, i) => {
          const bullets = pickBullets(job, cv.jobBullets);
          return h(
            View,
            { key: i, style: s.entry },
            h(View, { wrap: false }, Heading(`${job.role}, ${job.legalName ?? job.company} · ${job.city}`, range(job.start, job.end))),
            bullets.length ? Bullets(bullets, highlightPlan(bullets, job.stack)) : null,
          );
        }),
        kind === "industry" && teaching
          ? h(View, { style: s.entry, wrap: false }, Heading(`${teaching.role}, ${teaching.company} · ${teaching.city}`, teaching.period, teaching.cvLine))
          : null,
      ),

    // My own platform (profile.cvCurrentWork) and the one AI-built app the CVs list.
    currentWork: () => {
      const work = profile.cvCurrentWork;
      return Section(
        "Current work",
        h(
          View,
          { style: s.entry },
          h(View, { wrap: false }, Heading(work.title, range(work.start, "present"))),
          Bullets(work.bullets),
          h(
            View,
            { style: s.bullet, wrap: false },
            h(Text, { style: s.dot }, "•"),
            h(
              Text,
              { style: s.bulletText },
              "Live app: ",
              h(Text, { style: s.strong }, work.app.name),
              " (",
              h(Link, { style: s.link, src: work.app.url }, plainUrl(work.app.url)),
              "): ",
              work.app.summary,
            ),
          ),
        ),
      );
    },

    teaching: () =>
      teaching &&
      Section(
        "Teaching",
        h(
          View,
          { style: s.entry, wrap: false },
          Heading(`${teaching.role}, ${teaching.company} · ${teaching.city}`, teaching.period),
          h(Text, { style: { marginTop: 2 } }, marked(teaching.summary, teaching.stack)),
          Bullets(teaching.highlights),
        ),
      ),

    research: () => Section("Research interests", h(Text, null, cv.research.join("  ·  "))),

    education: () =>
      Section(
        "Education",
        ...profile.education.map((item, i) => {
          // Only the current degree, only when this CV has an "education" block: ECTS progress and course names, never grades.
          const extra = cv.education && item.end === "present" ? cv.education : null;
          return h(
            View,
            { key: i, style: s.entry, wrap: false },
            Heading([`${item.degree}, ${item.school}`, item.note].filter(Boolean).join(" · "), range(item.start, item.end), extra?.progress),
            extra?.courses?.length ? h(Text, { style: s.sub }, `Relevant courses: ${extra.courses.join(" · ")}`) : null,
          );
        }),
      ),

    projects: () =>
      Section(
        "Projects",
        ...cv.projects.map((pick, i) => {
          const repo = projects.find((p) => p.name === pick.repo);
          const summary = overrides[pick.repo]?.summary;
          if (!repo || !summary) throw new Error(`cv-focused.json: project "${pick.repo}" is not on the site or has no summary in overrides.json`);
          const url = `https://github.com/firehas123/${repo.name}`;
          const tech = repo.languages.slice(0, 3).map((l) => l.name).join(", ");
          return h(
            View,
            { key: i, style: s.entry, wrap: false },
            // One paragraph: title, summary, then the GitHub languages and the
            // repository link (real text, so parsers keep it).
            h(
              Text,
              null,
              // cv.shortProjects (industry, one page): the summary names the project
              // itself, so the title and the language list are left out.
              cv.shortProjects ? null : h(Text, { style: s.strong }, `${pick.title}. `),
              summary,
              " ",
              h(Text, { style: s.muted }, tech && !cv.shortProjects ? `${tech} · ` : "", h(Link, { style: s.link, src: url }, plainUrl(url))),
            ),
          );
        }),
      ),

    skills: () => {
      const known = knownSkillNames();
      // wrap: false keeps the short skills list together on one page.
      return h(View, { wrap: false }, Section(
        "Skills",
        ...cv.skills.map((group, i) => {
          const names = group.names.map((entry) => {
            const name = typeof entry === "string" ? entry : entry.name;
            if (!known.has(name)) throw new Error(`cv-focused.json: skill "${name}" is not in profile.json`);
            return typeof entry === "string" ? entry : entry.label;
          });
          return h(Text, { key: i, style: s.line }, h(Text, { style: s.strong }, `${group.group}: `), names.join(" · "));
        }),
      ));
    },

    certifications: () =>
      Section(
        "Certifications",
        // One paragraph to save space: "Name (detail) · Name (detail) …", or
        // cv.certificationsLine (the same certificates, shorter) when given.
        cv.certificationsLine ? h(Text, null, cv.certificationsLine) : h(Text, null, ...profile.certifications.flatMap((c, i) => [i ? "  ·  " : "", h(Text, { key: i, style: s.strong }, c.name), ` (${c.detail})`])),
      ),

    languages: () => Section("Languages", h(Text, null, languageLine())),

    // Industry, one page: both short lists under one heading.
    certificationsAndLanguages: () =>
      Section(
        "Certifications and languages",
        h(Text, { style: s.line }, h(Text, { style: s.strong }, "Certifications: "), cv.certificationsLine),
        h(Text, null, h(Text, { style: s.strong }, "Languages: "), languageLine()),
      ),
  };

  const linkedin = profile.links.find((l) => l.id === "linkedin" && l.show);
  const github = profile.links.find((l) => l.id === "github" && l.show);
  const site = SITE_URL;
  const contactParts = [
    linkedin && h(Link, { key: "li", style: s.link, src: linkedin.url }, plainUrl(linkedin.url)),
    github && h(Link, { key: "gh", style: s.link, src: github.url }, plainUrl(github.url)),
    h(Link, { key: "site", style: s.link, src: site }, plainUrl(site)),
    profile.cvShowEmail && profile.cvEmail && h(Link, { key: "mail", style: s.link, src: `mailto:${profile.cvEmail}` }, profile.cvEmail),
  ].filter(Boolean);
  const contact = contactParts.flatMap((part, i) => (i === 0 ? [part] : [h(Text, { key: `sep-${i}`, style: s.separator }, "|"), part]));

  const header = h(
    View,
    null,
    h(Text, { style: s.name }, profile.name),
    h(Text, { style: s.tagline }, cv.title),
    h(Text, { style: { color: COLOR.muted, fontWeight: 600, marginTop: 1 } }, [profile.city, profile.availability].filter(Boolean).join(" · ")),
    h(View, { style: s.contact }, ...contact),
  );

  return h(
    Document,
    { title: `${profile.name}, Curriculum Vitae`, author: profile.name, subject: cv.title, language: "en", creator: "scripts/build-cv-focused.mjs", producer: "react-pdf" },
    h(Page, { size: "A4", style: s.page }, header, ...cv.order.map((key) => sections[key]())),
  );
}

{
  mkdirSync(OUT_DIR, { recursive: true });
  for (const kind of ["university", "industry"]) {
    const file = focused[kind].file;
    const output = join(OUT_DIR, file);
    await renderToFile(buildCv(kind), output);
    const pdf = readFileSync(output);
    assertPlainText(pdf, file);
    const pages = (pdf.toString("latin1").match(/\/Type \/Page\b/g) ?? []).length;
    const note = pages > 2 ? `  WARNING: ${pages} pages; it should be 1 or 2` : "";
    console.log(`CV written to public/files/${file} (${pages} page${pages === 1 ? "" : "s"})${note}`);
  }
}
