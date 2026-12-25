// Words that point at Hassan's private infrastructure (addresses, ports, the
// machine's name, private tools). None of them may appear on the public site.
// Used by scripts/private-terms.test.mjs on the built pages, the texts and the CVs.

export const PRIVATE_TERMS = [
  { name: "ts.net address", re: /\bts\.net\b/i },
  { name: "tailnet URL", re: /\btail[0-9a-z]+\.ts\.net\b|https?:\/\/[^\s"]*tailnet/i },
  { name: "private port :84xx", re: /:84\d\d\b/ },
  { name: "Grafana", re: /grafana/i },
  { name: "news map", re: /news[\s-]?map/i },
  { name: "Markets Lab", re: /markets?[\s-]?lab/i },
  { name: "Problem Radar", re: /problem[\s-]?radar/i },
  { name: "Studio pipeline", re: /studio[\s-]?pipeline/i },
  { name: "job hunter", re: /job[\s-]?hunter/i },
  { name: "GEEKOM", re: /geekom/i },
];
// Allowed on purpose (Hassan, 25 Dec 2026): the node names of the architecture
// diagram on /ai-projects and the home page: Hub, Monitoring, Collectors,
// Private network, Desktop GPU PC, Headless computer, Watcher, Task inbox.
// "GitHub" is allowed elsewhere (project links) but not inside the diagram:
// see DIAGRAM_KEYS and the test.

/** The message keys (under aiProjects) that make up the architecture diagram. */
export const DIAGRAM_KEYS = ["lead", "edges", "nodes", "howTitle", "steps"];

/**
 * Text that may contain a term for a good reason, removed before the check:
 * - the job bullets and stack lists (Grafana was a tool at work, not his own);
 * - the CV "Current work" bullets (profile.cvCurrentWork, approved wording);
 * - Grafana as a plain item in a skills list, or next to Kibana (the job's tools);
 * - "my inbox" in the privacy notice (his email inbox).
 */
export function allowedTexts(profile) {
  const texts = [];
  for (const job of profile.experience ?? []) {
    for (const list of Object.values(job.highlights ?? {})) texts.push(...list);
    for (const text of Object.values(job.summary ?? {})) texts.push(text);
    // The job's stack as the CVs print it (space separated; reversed in Arabic).
    const stack = job.stack ?? [];
    texts.push(stack.join(" "), [...stack].reverse().join(" "));
  }
  // The CVs' "Current work" entry names his own monitoring stack on purpose
  // (Hassan, 25 Dec 2026: "Prometheus, Grafana and Loki"); it is English only.
  for (const bullet of profile.cvCurrentWork?.bullets ?? []) texts.push(bullet);
  // Bold markers (**word**) are not in the rendered text.
  return texts.filter((t) => /grafana/i.test(t)).map((t) => squash(t.replace(/\*\*/g, "")));
}

/** One space for any run of white space, no bidi marks (PDF text has both). */
function squash(text) {
  return text.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ");
}

/** The visible text and JSON-LD of a built HTML page (other scripts and tags removed). */
export function pageText(html) {
  return html
    .replace(/<script(?![^>]*application\/ld\+json)[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, "");
}

const ALLOWED_PATTERNS = [
  // Grafana as one item of a list: >Grafana<, "Grafana", · Grafana, Grafana, Kibana
  /(?<=[>"·,(\[]\s*)Grafana(?=\s*[<",·)\]])/g,
  // Grafana next to Kibana: the monitoring and logging tools of the Careem job
  // (PDF text can mangle the words around them, especially in Arabic).
  /Grafana(?=.{0,40}Kibana)|(?<=Kibana.{0,40})Grafana/gs,
  /\bmy inbox\b/gi,
  // The diagram's Monitoring box names its tools: "(Grafana, Prometheus, Loki)".
  /Grafana(?=\s*[,،]?\s*و?Prometheus)/g,
];

/** Decodes the few HTML entities that can split a word in rendered pages. */
function decode(text) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\\u0026/g, "&")
    .replace(/\\"/g, '"');
}

/** Returns the names of the private terms found in `text` (empty: clean). */
export function findPrivateTerms(text, allowed = []) {
  let rest = squash(decode(text));
  for (const a of allowed) rest = rest.split(a).join(" ");
  for (const re of ALLOWED_PATTERNS) rest = rest.replace(re, " ");
  return PRIVATE_TERMS.filter((term) => term.re.test(rest)).map((term) => {
    const i = rest.search(term.re);
    return `${term.name} ("…${rest.slice(Math.max(0, i - 40), i + 40).replace(/\s+/g, " ")}…")`;
  });
}
