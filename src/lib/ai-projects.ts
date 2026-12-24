// Typed access to src/data/ai-projects.json: my AI-built sites and private
// tools, already in the language of the page (like profile.ts does for the
// profile). The checks on the data live in scripts/ai-projects.test.mjs.

import { getLocale } from "next-intl/server";
import data from "@/data/ai-projects.json";
import { CATALOG_CODES, type Locale } from "@/i18n/config";
import { localize } from "../../scripts/lib/i18n.mjs";
import { featuredSites } from "../../scripts/lib/ai-projects.mjs";

/** A public live site: screenshot, one line, stack and link. */
export type AiSite = {
  id: string;
  name: string;
  url: string;
  /** Screenshot in public/work/, 960x600 webp. */
  image: string;
  stack: string[];
  summary: string;
  /** true = also on the home page and in the CVs. */
  featured: boolean;
};

/** A private tool: described only, never linked. */
export type PrivateTool = { id: string; name: string; stack: string[]; summary: string };

export type AiProjects = {
  numbers: { countedOn: string; tasksSince: string; tasks: number; tests: number };
  sites: AiSite[];
  privateTools: PrivateTool[];
};

const cache = new Map<Locale, AiProjects>();

/** The data with every text in `locale` (English where a text is missing). */
export function aiProjectsFor(locale: Locale): AiProjects {
  let result = cache.get(locale);
  if (!result) {
    result = localize(data, locale, CATALOG_CODES) as AiProjects;
    cache.set(locale, result);
  }
  return result;
}

/** The same, in the language of the page being rendered (server components). */
export async function getAiProjects(): Promise<AiProjects> {
  return aiProjectsFor(await getLocale());
}

/** The six featured sites for the home page. */
export function featured(projects: AiProjects): AiSite[] {
  return featuredSites(projects) as AiSite[];
}
