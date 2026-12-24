// Helpers for src/data/ai-projects.json (the "AI-built projects" page, the
// home page teaser and the CVs). Plain JavaScript so the website, the CV
// scripts and the tests share them. Tested in scripts/ai-projects.test.mjs.

/** The sites marked "featured": true, in file order (home page and CVs). */
export function featuredSites(data) {
  return data.sites.filter((site) => site.featured === true);
}

/** "https://mhc-tools.vercel.app/" -> "mhc-tools.vercel.app" (shown under a card). */
export function hostOf(url) {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

// Things that must never be shown for private tools or in the diagram:
// tailnet names, private IP ranges, ports and internal host names.
const PRIVATE_PATTERNS = [/\.ts\.net/i, /\btail[0-9a-f]{4,}/i, /\b100\.\d+\.\d+\.\d+/, /\b192\.168\./, /\b10\.\d+\.\d+\.\d+/, /:\d{2,5}\b/, /localhost/i, /\bgkm\b/i];

/** True when a text contains something that looks like a private address. */
export function looksPrivate(text) {
  return PRIVATE_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Every problem in the data as a list of strings (empty = fine): each text in
 * all languages, public sites with an https link and a screenshot, no
 * private tools, nothing that looks like an internal address.
 */
export function aiProjectProblems(data, languages, fileExists) {
  const problems = [];
  const ids = new Set();
  const checkText = (where, summary) => {
    for (const code of languages) {
      if (!summary?.[code]?.trim()) problems.push(`${where}: summary.${code} missing`);
    }
    for (const text of Object.values(summary ?? {})) {
      if (looksPrivate(text)) problems.push(`${where}: text looks like it contains an internal address`);
    }
  };
  for (const site of data.sites) {
    const where = `sites.${site.id}`;
    if (ids.has(site.id)) problems.push(`${where}: duplicate id`);
    ids.add(site.id);
    if (!/^https:\/\/[^/]+\.[a-z]+\/?$/.test(site.url ?? "")) problems.push(`${where}: url must be a public https address`);
    if (!site.image || !fileExists(`public${site.image}`)) problems.push(`${where}: screenshot missing`);
    if (!site.stack?.length) problems.push(`${where}: stack missing`);
    checkText(where, site.summary);
  }
  if ("privateTools" in data) problems.push("privateTools: only sites anyone can open are listed (private tools are not shown)");
  if (featuredSites(data).length !== 6) problems.push("exactly 6 sites must be featured (home page grid and the one-page CV)");
  return problems;
}

/**
 * What is wrong with a fetched page, as a visitor would see it (empty = fine).
 * `page`: the HTTP status, the address after redirects and the HTML.
 * Used by scripts/ai-links.test.mjs; tested offline in ai-projects.test.mjs.
 */
export function linkProblems(url, page) {
  const problems = [];
  if (page.status !== 200) problems.push(`status ${page.status}`);
  let host = "";
  try {
    host = new URL(page.finalUrl).hostname;
  } catch {
    problems.push("no final address");
  }
  if (host && host !== new URL(url).hostname) problems.push(`redirects to another host (${host})`);
  if (looksPrivate(page.finalUrl.replace(/^https?:\/\//, ""))) problems.push("ends on a private address");
  const html = page.html ?? "";
  if (/<input[^>]+type=["']?password/i.test(html)) problems.push("asks for a password");
  const title = (html.match(/<title[^>]*>([^<]*)/i)?.[1] ?? "").trim();
  if (!title) problems.push("page has no title");
  if (/\b(404|500|not found|error|log ?in|sign ?in|authentication)\b/i.test(title)) problems.push(`title looks like an error or login page ("${title}")`);
  return problems;
}
