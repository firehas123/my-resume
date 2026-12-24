// Opens every site listed in src/data/ai-projects.json from the public
// internet, the way a visitor would (plain HTTPS, not signed in), and fails
// when one stops working: not 200 after redirects, sent somewhere else (a
// login page, another host, a private network address), an error page, or a
// password field on the first page. Run with `npm test` (needs internet).
// Set SKIP_LINK_CHECK=1 to skip it when working offline.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { linkProblems } from "./lib/ai-projects.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(readFileSync(join(ROOT, "src/data/ai-projects.json"), "utf8"));

async function check(url) {
  // A few tries: one slow cold start must not fail the check.
  let last = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        redirect: "follow",
        signal: AbortSignal.timeout(20_000),
        headers: { "user-agent": "Mozilla/5.0 (compatible; resume-link-check)", accept: "text/html" },
      });
      const html = await response.text();
      const problems = linkProblems(url, { status: response.status, finalUrl: response.url, html });
      if (!problems.length) return [];
      last = problems.join("; ");
    } catch (error) {
      last = `could not be opened (${error.name})`;
    }
  }
  return [`${url}: ${last}`];
}

test("every listed AI-built site opens publicly", { skip: process.env.SKIP_LINK_CHECK === "1" }, async () => {
  const results = await Promise.all(data.sites.map((site) => check(site.url)));
  assert.deepEqual(results.flat(), []);
});
