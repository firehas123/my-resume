// Builds the downloadable CVs, one per language, from src/data/profile.json:
// public/files/cv-<code>.pdf for every language in src/i18n/languages.json.
// The PDFs and the website always say the same thing.
//
//   npm run cv          (also runs before every `npm run build` and `npm run dev`)
//
// Uses react-pdf (no browser needed) with the site's font, Manrope, plus the
// font for the language's script (Cairo for Arabic), embedded in each PDF.
// Right-to-left languages are laid out right to left. react-pdf shapes
// Arabic letters correctly but does not order the words of right-to-left
// text, so such text is laid out word by word (see T() and scripts/lib/rtl.mjs).
//
// Each job shows its tech stack ("stack" in profile.json) as a line of small
// chips under its title, and the first mention of each stack term in the
// job's bullets is bold; chips and bold terms are coloured by their group
// (Java, data, DevOps, security, testing; colorOf() in scripts/lib/stack.mjs). All of
// it stays real text, so applicant-tracking systems can read it.
//
// Every CV must fit on one A4 page, so it has no profile summary (the
// website shows that) and the spacing below is tight on purpose; the build
// prints a warning if a language needs a second page.
//
// On purpose the PDF contains no phone number. It shows an email address
// only when "cvShowEmail" is true in profile.json, and the photo only when
// "cvShowPhoto" is true. The section titles and the few fixed words come from
// messages/<code>.json ("cvDocument").
//
// Plain React.createElement calls (aliased as `h`) because this is a .mjs
// file without JSX.

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { Document, Font, Image, Link, Page, StyleSheet, Text, View, renderToFile } from "@react-pdf/renderer";
import { featuredSites } from "./lib/ai-projects.mjs";
import { localize, mergeMessages } from "./lib/i18n.mjs";
import { NO_LIGATURES, assertPlainText } from "./lib/pdf-text.mjs";
import { hasRtl, rtlWords } from "./lib/rtl.mjs";
import { colorOf, findTerm, highlightPlan, markTerms } from "./lib/stack.mjs";

const h = React.createElement;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (path) => JSON.parse(readFileSync(join(ROOT, path), "utf8"));

const config = readJson("src/i18n/languages.json");
const rawProfile = readJson("src/data/profile.json");
// My AI-built live sites; the "featured" ones are linked in the CV header.
const rawAiProjects = readJson("src/data/ai-projects.json");
const english = readJson("messages/en.json");
const codes = new Set(Object.keys(config.catalog));
const OUT_DIR = join(ROOT, "public", "files");

// The live site's address, printed in the header. On Vercel the production
// domain is known at build time; CV_SITE_URL or NEXT_PUBLIC_SITE_URL override it.
const SITE_URL = (
  process.env.CV_SITE_URL ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://my-resume-pied-tau.vercel.app")
).replace(/\/$/, "");

// Colours from globals.css (light theme): text, muted text, the one accent,
// hairline. All dark enough to print well in black and white.
const COLOR = { text: "#17140f", muted: "#5d554b", accent: "#34434e", line: "#e2dacd" };


// ---------------------------------------------------------------------------
// Fonts
// ---------------------------------------------------------------------------

const WEIGHTS = [400, 600, 700, 800];
const fontsource = (pkg, file) => join(ROOT, "node_modules", pkg, "files", file);

// Manrope in two parts: Latin, and Latin Extended (Turkish ğ, ş, ı, İ ...).
for (const weight of WEIGHTS) {
  Font.register({ family: "Manrope", src: fontsource("@fontsource/manrope", `manrope-latin-${weight}-normal.woff`), fontWeight: weight });
  Font.register({ family: "ManropeExt", src: fontsource("@fontsource/manrope", `manrope-latin-ext-${weight}-normal.woff`), fontWeight: weight });
}

/** Registers the font for a script (from "scripts" in languages.json) and returns its family name, or null. */
const scriptFamilies = new Map();
function scriptFamily(script) {
  if (scriptFamilies.has(script)) return scriptFamilies.get(script);
  const pkg = config.scripts[script]?.cv;
  let family = null;
  if (pkg) {
    const base = pkg.split("/").pop(); // "@fontsource/cairo" -> "cairo"
    const files = WEIGHTS.map((weight) => [weight, fontsource(pkg, `${base}-${script}-${weight}-normal.woff`)]);
    const missing = files.filter(([, file]) => !existsSync(file));
    if (missing.length) {
      throw new Error(`The CV needs the font package ${pkg} for ${script} (missing ${missing[0][1]}). Run: npm install -D ${pkg}`);
    }
    family = `Script-${script}`;
    for (const [weight, src] of files) Font.register({ family, src, fontWeight: weight });
  }
  scriptFamilies.set(script, family);
  return family;
}

// Keep words whole (react-pdf would otherwise hyphenate anywhere).
Font.registerHyphenationCallback((word) => [word]);

// ---------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------

/** Fills "{name}"-style placeholders in a message. */
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);

function messagesFor(code) {
  const file = join(ROOT, "messages", `${code}.json`);
  return existsSync(file) ? mergeMessages(english, JSON.parse(readFileSync(file, "utf8"))) : english;
}

/** "2024-12" -> "12/2024" (numeric) or "Dec 2024" / "déc. 2024" (month names of the language). A year alone ("2026") stays as is. */
function formatMonth(value, entry) {
  if (/^\d{4}$/.test(value)) return value;
  const [year, month] = value.split("-").map(Number);
  if (entry.cvDates === "numeric") return `${String(month).padStart(2, "0")}/${year}`;
  return new Intl.DateTimeFormat(entry.intl, { month: "short", year: "numeric", timeZone: "UTC" }).format(Date.UTC(year, month - 1, 1));
}

const plainUrl = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

// Style properties that belong to the box (spacing, borders) versus the
// letters, for right-to-left text split into word boxes (see T() below).
const BOX_KEYS = new Set(["marginTop", "marginBottom", "paddingTop", "paddingBottom", "borderTopWidth", "borderTopColor", "borderBottomWidth", "borderBottomColor", "flex", "flexShrink", "flexWrap"]);
const layoutOnly = (style) => Object.fromEntries(Object.entries(style ?? {}).filter(([key]) => BOX_KEYS.has(key)));
const textOnly = (styles) => Object.fromEntries(styles.flatMap((style) => Object.entries(style ?? {})).filter(([key]) => !BOX_KEYS.has(key)));

// ---------------------------------------------------------------------------
// One CV
// ---------------------------------------------------------------------------

function buildCv(code) {
  const entry = config.catalog[code];
  const rtl = entry.dir === "rtl";
  const primary = config.primary.includes(code);
  const profile = localize(rawProfile, code, codes);
  const m = messagesFor(code);
  const words = m.cvDocument;
  const family = ["Manrope", "ManropeExt", scriptFamily(entry.script)].filter(Boolean);
  const joined = entry.letters === false; // joined scripts: no letter spacing, no capitals

  const month = (value) => (!value || value === "present" ? m.dates.present : formatMonth(value, entry));
  const range = (start, end) => fill(words.range, { start: month(start), end: month(end) });
  // Mirrors a row for right-to-left languages.
  const row = rtl ? "row-reverse" : "row";
  const align = rtl ? "right" : "left";

  const s = StyleSheet.create({
    // No ligatures in Latin text: Manrope joins "fi", "ff" and "tt" into one
    // glyph, and many job-portal parsers then read "Chattha" as "Chatha" or
    // "firehas123" as "frehas123". Joined scripts (Arabic) keep theirs, they need them.
    page: { ...(joined ? {} : { fontFeatureSettings: NO_LIGATURES }), fontFamily: family, fontSize: 8.7, lineHeight: joined ? 1.45 : 1.32, color: COLOR.text, paddingVertical: 22, paddingHorizontal: 36, textAlign: align },
    docHeading: { fontSize: 7.5, fontWeight: 700, letterSpacing: joined ? 0 : 1.4, textTransform: joined ? "none" : "uppercase", color: COLOR.muted, marginBottom: 4 },
    headerRow: { flexDirection: row, justifyContent: "space-between", alignItems: "flex-start" },
    name: { fontSize: 22, lineHeight: 1.15, fontWeight: 800, letterSpacing: joined ? 0 : -0.4 },
    tagline: { fontSize: 10.5, fontWeight: 600, color: COLOR.accent, marginTop: 2 },
    contact: { flexDirection: row, flexWrap: "wrap", marginTop: 6, color: COLOR.muted, fontSize: 8.5 },
    separator: { color: COLOR.line, marginHorizontal: 6 },
    link: { color: COLOR.muted, textDecoration: "none" },
    photo: { width: 64, height: 64, borderRadius: 32, objectFit: "cover" },
    translated: { marginTop: 6, paddingTop: 4, borderTopWidth: 1, borderTopColor: COLOR.line, fontSize: 8, color: COLOR.muted },
    section: { marginTop: 6 },
    heading: {
      fontSize: 8,
      fontWeight: 800,
      letterSpacing: joined ? 0 : 1.2,
      textTransform: joined ? "none" : "uppercase",
      color: COLOR.accent,
      paddingBottom: 2,
      marginBottom: 4,
      borderBottomWidth: 1,
      borderBottomColor: COLOR.line,
    },
    entry: { marginBottom: 4 },
    row: { flexDirection: row, justifyContent: "space-between", alignItems: "baseline" },
    rowMain: { flex: 1, paddingRight: rtl ? 0 : 10, paddingLeft: rtl ? 10 : 0 },
    title: { fontSize: 10.5, fontWeight: 700 },
    // The dates keep their width; the title beside them wraps instead.
    // Dates never wrap: "12/2023 – 04/2024" stays on one line in every language.
    meta: { color: COLOR.muted, fontWeight: 600, flexShrink: 0, flexWrap: "nowrap" },
    sub: { fontWeight: 600, color: COLOR.muted, marginTop: 1 },
    bullets: { marginTop: 2 },
    bullet: { flexDirection: row, marginBottom: 0.5 },
    dot: { width: 10, color: COLOR.accent, textAlign: align },
    bulletText: { flex: 1 },
    // A stack term in a bullet: bold, in its group's colour (see marked()).
    mark: { fontWeight: 700, color: COLOR.accent },
    // "Stack:" and the chips, on one line under the job's place (wrapping if needed).
    stack: { flexDirection: row, flexWrap: "wrap", alignItems: "center", columnGap: 3, rowGap: 2, marginTop: 2.5 },
    stackLabel: { fontSize: 7.5, lineHeight: 1.25, paddingTop: 0.3, fontWeight: 700, color: COLOR.muted, marginRight: rtl ? 0 : 1, marginLeft: rtl ? 1 : 0 },
    // A rounded outline chip: text and border in the group's colour on white (see Stack()).
    chip: { borderWidth: 0.6, borderColor: COLOR.accent, borderRadius: 5, paddingHorizontal: 4, paddingTop: 0, paddingBottom: 0.8 },
    chipText: { fontSize: 7, lineHeight: 1.25, fontWeight: 700, color: COLOR.accent },
    columns: { flexDirection: row, gap: 24 },
    column: { flex: 1 },
    item: { marginBottom: 3 },
    strong: { fontWeight: 700 },
    muted: { color: COLOR.muted },
  });

  const linkedin = profile.links.find((l) => l.id === "linkedin" && l.show);
  const github = profile.links.find((l) => l.id === "github" && l.show);
  const siteForLanguage = `${SITE_URL}/${code}`;

  /** A text with the given terms marked (see s.mark): plain strings and nested <Text>s. */
  const marked = (text, terms) =>
    terms.length ? markTerms(text, terms).map((piece, i) => (piece.mark ? h(Text, { key: i, style: [s.mark, { color: colorOf(piece.text, COLOR.accent) }] }, piece.text) : piece.text)) : text;

  /**
   * A text. Right-to-left text becomes a row of words placed from the right,
   * wrapping like a paragraph; everything else is a normal <Text>.
   * `terms`: stack terms to mark, each at its first match.
   */
  function T(style, text, props = {}, terms = []) {
    if (!rtl || !hasRtl(text)) return h(Text, { ...props, style }, marked(text, terms));
    // The terms are Latin, so each lies inside one left-to-right piece; the
    // pieces come in reading order, so the first match is marked.
    const pending = new Set(terms);
    const markRun = (runText) => {
      const here = [...pending].filter((term) => findTerm(runText, term) !== -1);
      for (const term of here) pending.delete(term);
      return marked(runText, here);
    };
    const flat = [].concat(style ?? []);
    return h(
      View,
      { ...props, style: { flexDirection: "row-reverse", flexWrap: "wrap", columnGap: 2.6, ...Object.assign({}, ...flat.map(layoutOnly)) } },
      ...rtlWords(text).map((word, i) =>
        h(
          View,
          { key: i, style: { flexDirection: "row-reverse" } },
          ...word.flatMap((run, j) => [
            h(Text, { key: `t${j}`, style: textOnly(flat) }, run.rtl ? run.text : markRun(run.text)),
            // In right-to-left text the punctuation sits to the left of its word.
            run.punctuation ? h(Text, { key: `p${j}`, style: textOnly(flat) }, run.punctuation) : null,
          ]),
        ),
      ),
    );
  }

  function Section(title, ...children) {
    // minPresenceAhead: a heading never sits alone at the bottom of a page.
    return h(View, { style: s.section }, T(s.heading, title, { minPresenceAhead: 40 }), ...children);
  }

  /** Bullets; `plan[i]` lists the stack terms to mark in bullet i. */
  function Bullets(items, plan = []) {
    return h(
      View,
      { style: s.bullets },
      ...items.map((text, i) =>
        h(
          View,
          { key: i, style: s.bullet, wrap: false },
          h(Text, { style: s.dot }, "•"),
          h(View, { style: s.bulletText }, T(null, text, {}, plan[i] ?? [])),
        ),
      ),
    );
  }

  /** "Stack:" followed by one chip per technology (mirrored in right-to-left languages). */
  function Stack(names) {
    if (!names?.length) return null;
    return h(
      View,
      { style: s.stack },
      T(s.stackLabel, words.stack),
      ...names.map((name, i) => {
        // Only the colour changes per group, so the layout stays the same.
        const color = colorOf(name, COLOR.accent);
        return h(View, { key: i, style: [s.chip, { borderColor: color }] }, h(Text, { style: [s.chipText, { color }] }, name));
      }),
    );
  }

  // Header: "Lebenslauf" / "Curriculum Vitae", name, title, contact line.
  // Addresses and the email stay left to right inside right-to-left text.
  const contactParts = [
    T(null, profile.city, { key: "city" }),
    linkedin && h(Link, { key: "li", style: s.link, src: linkedin.url }, plainUrl(linkedin.url)),
    github && h(Link, { key: "gh", style: s.link, src: github.url }, plainUrl(github.url)),
    h(Link, { key: "site", style: s.link, src: siteForLanguage }, plainUrl(siteForLanguage)),
    profile.cvShowEmail && profile.cvEmail && h(Link, { key: "mail", style: s.link, src: `mailto:${profile.cvEmail}` }, profile.cvEmail),
  ].filter(Boolean);
  const contact = contactParts.flatMap((part, i) => (i === 0 ? [part] : [h(Text, { key: `sep-${i}`, style: s.separator }, "|"), part]));

  const liveApps = rtl ? [] : featuredSites(localize(rawAiProjects, code, codes));
  const photoFile = profile.cvShowPhoto && profile.cvPhoto ? join(ROOT, "public", profile.cvPhoto) : null;
  const header = h(
    View,
    null,
    h(
      View,
      { style: s.headerRow },
      h(
        View,
        { style: { flex: 1 } },
        T(s.docHeading, words.heading),
        T(s.name, profile.name),
        // "Software Engineer · Open to work from 6 Jan 2027, anywhere in the EU" (one line).
        T(s.tagline, [profile.title, profile.availability].filter(Boolean).join("  ·  ")),
        h(View, { style: s.contact }, ...contact),
        // My AI-built live sites (ai-projects.json, "featured"): one line of linked
        // names, no heading, so the CV stays on one page. Private tools are left out.
        liveApps.length > 0 &&
          h(
            Text,
            { style: { marginTop: 3, fontSize: 8.5 } },
            h(Text, { style: [s.strong, { color: COLOR.muted }] }, `${words.liveWork}: `),
            ...liveApps.flatMap((w, i) => [
              i > 0 ? h(Text, { key: `sep-${i}`, style: s.muted }, "  ·  ") : null,
              h(Link, { key: `l-${i}`, style: { color: COLOR.accent, fontWeight: 700, textDecoration: "none" }, src: w.url }, w.name),
            ]),
          ),
      ),
      photoFile && existsSync(photoFile) ? h(Image, { style: s.photo, src: photoFile }) : null,
    ),
    // Honesty line on CVs that are not in one of my working languages.
    !primary &&
      T(
        s.translated,
        fill(words.translated, {
          languages: new Intl.ListFormat(entry.intl, { type: "conjunction" }).format(
            profile.languages.map((l) => (l.level ? `${l.name} (${l.level})` : l.name)),
          ),
        }),
      ),
  );

  // No profile summary in the PDF: the CV must fit on one A4 page. The
  // website still shows it (cvProfile stays in profile.json).

  const experience = Section(
    words.experience,
    ...profile.experience.map((job, i) =>
      // The teaching entry: one short line (title, period, cvLine), no bullets.
      job.cvLine ? h(
        View,
        { key: i, style: s.entry, wrap: false },
        h(
          View,
          { style: s.row },
          h(View, { style: s.rowMain }, T(s.title, fill(words.roleAt, { role: job.role, company: job.company }))),
          T(s.meta, job.period ?? range(job.start, job.end)),
        ),
        T(s.sub, `${fill(words.place, { city: job.city, country: job.country })} · ${job.cvLine}`),
      ) : h(
        View,
        { key: i, style: s.entry },
        // Keep a job's heading with its first lines (no orphaned headings).
        h(
          View,
          { wrap: false },
          h(
            View,
            { style: s.row },
            h(View, { style: s.rowMain }, T(s.title, fill(words.roleAt, { role: job.role, company: job.legalName ?? job.company }))),
            T(s.meta, range(job.start, job.end)),
          ),
          T(s.sub, fill(words.place, { city: job.city, country: job.country })),
          Stack(job.stack),
        ),
        Bullets(job.highlights, highlightPlan(job.highlights, job.stack)),
      ),
    ),
  );

  const education = Section(
    words.education,
    ...profile.education.map((item, i) =>
      h(
        View,
        { key: i, style: s.entry, wrap: false },
        h(View, { style: s.row }, h(View, { style: s.rowMain }, T(s.title, item.degree)), T(s.meta, range(item.start, item.end))),
        T(s.sub, [item.school, item.note].filter(Boolean).join(" · ")),
      ),
    ),
  );

  // A no-break space keeps each "·" with the word before it when lines wrap.
  // wrap: false keeps the short skills list with its heading on one page
  // (minPresenceAhead alone could leave the heading alone at a page bottom).
  // Skills with "cv": false in profile.json are shown on the website only
  // (the CV has to stay on one A4 page in every language).
  const cvSkills = profile.skills.filter((skill) => skill.cv !== false);
  const skills = h(View, { wrap: false }, Section(words.skills, T(null, cvSkills.map((skill) => skill.name).join("\u00a0· "))));

  const certifications = Section(
    words.certifications,
    ...profile.certifications.map((c, i) =>
      // Name and detail on one line (wrapping when long) to keep the CV on one page.
      rtl
        ? h(View, { key: i, style: s.item, wrap: false }, T(s.strong, c.name), T(s.muted, c.detail))
        : h(View, { key: i, style: s.item, wrap: false }, h(Text, null, h(Text, { style: s.strong }, c.name), h(Text, { style: s.muted }, `  ${c.detail}`))),
    ),
  );

  // One line: "English C1 · German A2" (pieces placed in the reading direction).
  const languages = Section(
    words.languages,
    h(
      View,
      { style: { flexDirection: row, flexWrap: "wrap", columnGap: 8 } },
      ...profile.languages.map((l, i) =>
        h(View, { key: i, style: { flexDirection: row, columnGap: 4 } }, T(s.strong, l.name), l.level ? T(s.muted, l.level) : null),
      ),
    ),
  );

  // Below the experience: two columns (mirrored in right-to-left languages).
  const lower = h(
    View,
    { style: s.columns },
    h(View, { style: [s.column, { flex: 1.4 }] }, education, skills),
    // Translated CVs already name the languages and levels in the header line
    // ("translated" above), so only the working-language CVs repeat them here.
    h(View, { style: s.column }, certifications, primary ? languages : null),
  );

  return h(
    Document,
    {
      title: `${profile.name}, ${words.heading}`,
      author: profile.name,
      subject: words.heading,
      language: code,
      creator: "scripts/build-cv.mjs",
      producer: "react-pdf",
    },
    h(Page, { size: "A4", style: s.page }, header, experience, lower),
  );
}

// ---------------------------------------------------------------------------
// Build every language, and remove CVs of languages no longer configured.
// ---------------------------------------------------------------------------

mkdirSync(OUT_DIR, { recursive: true });
for (const file of readdirSync(OUT_DIR)) {
  const match = /^cv-([a-z]{2,3})\.pdf$/.exec(file);
  if (match && !config.languages.includes(match[1])) rmSync(join(OUT_DIR, file));
}

for (const code of config.languages) {
  const output = join(OUT_DIR, `cv-${code}.pdf`);
  await renderToFile(buildCv(code), output);
  // Fails the build if a ligature slipped into the text layer (not for joined scripts like Arabic).
  if (config.catalog[code].letters !== false) assertPlainText(readFileSync(output), `cv-${code}.pdf`);
  // A rough page count: one "/Type /Page" object per page.
  const pages = (readFileSync(output, "latin1").match(/\/Type \/Page\b/g) ?? []).length;
  const note = pages > 1 ? `  WARNING: ${pages} pages; the CV should fit on one A4 page` : "";
  console.log(`CV written to public/files/cv-${code}.pdf (${pages} page${pages === 1 ? "" : "s"})${note}`);
}
