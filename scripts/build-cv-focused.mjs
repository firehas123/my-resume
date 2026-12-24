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

import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { Document, Font, Link, Page, StyleSheet, Text, View, renderToFile } from "@react-pdf/renderer";
import { featuredSites } from "./lib/ai-projects.mjs";
import { localize } from "./lib/i18n.mjs";
import { NO_LIGATURES, assertPlainText } from "./lib/pdf-text.mjs";
import { colorOf, highlightPlan, markTerms } from "./lib/stack.mjs";

const h = React.createElement;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (path) => JSON.parse(readFileSync(join(ROOT, path), "utf8"));

const config = readJson("src/i18n/languages.json");
const profile = localize(readJson("src/data/profile.json"), "en", new Set(Object.keys(config.catalog)));
// My AI-built live sites (English); the "featured" ones go into the CV.
const liveSites = featuredSites(localize(readJson("src/data/ai-projects.json"), "en", new Set(Object.keys(config.catalog))));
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

const COLOR = { text: "#17140f", muted: "#5d554b", accent: "#34434e", line: "#e2dacd" };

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

const s = StyleSheet.create({
  page: { fontFeatureSettings: NO_LIGATURES, fontFamily: ["Manrope", "ManropeExt"], fontSize: 9, lineHeight: 1.35, color: COLOR.text, paddingVertical: 32, paddingHorizontal: 40 },
  docHeading: { fontSize: 7.5, fontWeight: 700, letterSpacing: 1.4, textTransform: "uppercase", color: COLOR.muted, marginBottom: 4 },
  name: { fontSize: 22, lineHeight: 1.15, fontWeight: 800, letterSpacing: -0.4 },
  tagline: { fontSize: 10.5, fontWeight: 600, color: COLOR.accent, marginTop: 2 },
  contact: { flexDirection: "row", flexWrap: "wrap", marginTop: 6, color: COLOR.muted, fontSize: 8.5 },
  separator: { color: COLOR.line, marginHorizontal: 6 },
  link: { color: COLOR.muted, textDecoration: "none" },
  section: { marginTop: 10 },
  heading: { fontSize: 8, fontWeight: 800, letterSpacing: 1.2, textTransform: "uppercase", color: COLOR.accent, paddingBottom: 2, marginBottom: 5, borderBottomWidth: 1, borderBottomColor: COLOR.line },
  entry: { marginBottom: 5 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  rowMain: { flex: 1, paddingRight: 10 },
  title: { fontSize: 10.5, fontWeight: 700 },
  meta: { color: COLOR.muted, fontWeight: 600, flexShrink: 0 },
  sub: { fontWeight: 600, color: COLOR.muted, marginTop: 1 },
  bullets: { marginTop: 2 },
  bullet: { flexDirection: "row", marginBottom: 0.5 },
  dot: { width: 10, color: COLOR.accent },
  bulletText: { flex: 1 },
  mark: { fontWeight: 700 },
  stack: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 3, rowGap: 2, marginTop: 2.5 },
  stackLabel: { fontSize: 7.5, lineHeight: 1.25, fontWeight: 700, color: COLOR.muted, marginRight: 1 },
  chip: { borderWidth: 0.6, borderRadius: 5, paddingHorizontal: 4, paddingBottom: 0.8 },
  chipText: { fontSize: 7, lineHeight: 1.25, fontWeight: 700 },
  strong: { fontWeight: 700 },
  muted: { color: COLOR.muted },
  line: { marginBottom: 2 },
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

function Stack(names) {
  if (!names?.length) return null;
  return h(
    View,
    { style: s.stack },
    h(Text, { style: s.stackLabel }, "Stack:"),
    ...names.map((name, i) => {
      const color = colorOf(name, COLOR.accent);
      return h(View, { key: i, style: [s.chip, { borderColor: color }] }, h(Text, { style: [s.chipText, { color }] }, name));
    }),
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

function buildCv(kind) {
  const cv = focused[kind];
  const jobs = profile.experience.filter((job) => !job.cvLine);
  const teaching = profile.experience.find((job) => job.cvLine);
  const place = (job) => `${job.city}, ${job.country}`;

  const sections = {
    profile: () => Section("Profile", h(Text, null, profile.cvProfile)),

    // Industry: every job in full, then the teaching entry as one short line.
    // University: each job with its summary and the first `jobBullets` bullets.
    experience: () =>
      Section(
        "Experience",
        ...jobs.map((job, i) => {
          const bullets = cv.jobBullets ? job.highlights.slice(0, cv.jobBullets) : job.highlights;
          return h(
            View,
            { key: i, style: s.entry },
            h(View, { wrap: false }, Heading(`${job.role}, ${job.legalName ?? job.company}`, range(job.start, job.end), place(job)), cv.jobBullets ? null : Stack(job.stack)),
            Bullets(bullets, highlightPlan(bullets, job.stack)),
          );
        }),
        kind === "industry" && teaching
          ? h(View, { style: s.entry, wrap: false }, Heading(`${teaching.role}, ${teaching.company}`, teaching.period, `${place(teaching)} · ${teaching.cvLine}`))
          : null,
      ),

    teaching: () =>
      teaching &&
      Section(
        "Teaching",
        h(
          View,
          { style: s.entry, wrap: false },
          Heading(`${teaching.role}, ${teaching.company}`, teaching.period, place(teaching)),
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
            Heading(item.degree, range(item.start, item.end), [item.school, item.note, extra?.progress].filter(Boolean).join(" · ")),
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
            h(Text, { style: s.strong }, pick.title),
            h(Text, null, summary),
            // Languages from GitHub, then the repository link (real text, so parsers keep it).
            h(Text, { style: s.muted }, tech ? `${tech} · ` : "", h(Link, { style: s.link, src: url }, plainUrl(url))),
          );
        }),
      ),

    // My AI-built live sites (ai-projects.json, "featured"), with link and one line.
    // The title says honestly how they are made: designed, specified and run by
    // me, code written with AI coding agents.
    liveWork: () =>
      Section(
        "Live projects (MHC Labs, built with AI coding agents)",
        // One compact paragraph per app: name, link, one line. Private tools are left out.
        ...liveSites.map((w, i) =>
          h(
            Text,
            { key: i, style: { marginBottom: 2 } },
            h(Text, { style: s.strong }, w.name),
            h(Text, { style: s.muted }, "  ", h(Link, { style: s.link, src: w.url }, plainUrl(w.url)), "  "),
            w.summary,
          ),
        ),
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
        ...profile.certifications.map((c, i) => h(Text, { key: i, style: s.line }, h(Text, { style: s.strong }, c.name), h(Text, { style: s.muted }, ` · ${c.detail}`))),
      ),

    languages: () => Section("Languages", h(Text, null, profile.languages.map((l) => (l.level ? `${l.name} ${l.level}` : l.name)).join("  ·  "))),
  };

  const linkedin = profile.links.find((l) => l.id === "linkedin" && l.show);
  const github = profile.links.find((l) => l.id === "github" && l.show);
  const site = `${SITE_URL}/en`;
  const contactParts = [
    h(Text, { key: "city" }, profile.city),
    linkedin && h(Link, { key: "li", style: s.link, src: linkedin.url }, plainUrl(linkedin.url)),
    github && h(Link, { key: "gh", style: s.link, src: github.url }, plainUrl(github.url)),
    h(Link, { key: "site", style: s.link, src: site }, plainUrl(site)),
    profile.cvShowEmail && profile.cvEmail && h(Link, { key: "mail", style: s.link, src: `mailto:${profile.cvEmail}` }, profile.cvEmail),
  ].filter(Boolean);
  const contact = contactParts.flatMap((part, i) => (i === 0 ? [part] : [h(Text, { key: `sep-${i}`, style: s.separator }, "|"), part]));

  const header = h(
    View,
    null,
    h(Text, { style: s.docHeading }, "Curriculum Vitae"),
    h(Text, { style: s.name }, profile.name),
    h(Text, { style: s.tagline }, cv.title),
    profile.availability ? h(Text, { style: { color: COLOR.muted, fontWeight: 600, marginTop: 1 } }, profile.availability) : null,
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
