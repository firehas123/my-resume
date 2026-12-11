// Structured data (schema.org JSON-LD) for search engines: who the site is
// about. Built from profile.json only, so it never says more than the page.
// No email, phone or street address (see CLAUDE.md).

import type { Locale } from "@/i18n/config";
import { profileFor } from "./profile";
import type { Project } from "./projects";
import { absoluteUrl } from "./seo";

export function personJsonLd(locale: Locale) {
  const profile = profileFor(locale);
  const english = profileFor("en");
  const url = absoluteUrl("/", locale);
  const study = english.education.find((e) => e.end === "present");
  const skills = english.skills.map((s) => s.name);
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${absoluteUrl("/", "en")}#person`,
    name: profile.name,
    alternateName: profile.shortName,
    jobTitle: profile.title,
    description: profile.intro.pitch,
    url,
    // The portrait the About section shows.
    image: new URL(english.about.image, url).toString(),
    address: { "@type": "PostalAddress", addressLocality: english.city, addressCountry: "DE" },
    alumniOf: english.education.filter((e) => e.end !== "present").map((e) => ({ "@type": "CollegeOrUniversity", name: e.school })),
    ...(study ? { affiliation: { "@type": "CollegeOrUniversity", name: study.school } } : {}),
    knowsAbout: [...skills, "Artificial intelligence", "Large language models"],
    knowsLanguage: english.languages.map((l) => l.name),
    sameAs: english.links.filter((l) => l.show).map((l) => l.url),
  };
}

/** The JSON for a <script type="application/ld+json">. "<" is escaped so it can never close the script tag. */
export function jsonLdText(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** Home > this page, as search results show it. */
function breadcrumb(locale: Locale, name: string, url: string) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: profileFor(locale).shortName, item: absoluteUrl("/", locale) },
      { "@type": "ListItem", position: 2, name, item: url },
    ],
  };
}

const personRef = () => ({ "@type": "Person", "@id": `${absoluteUrl("/", "en")}#person`, name: profileFor("en").name });

/** A project page: the code and who wrote it (a fork names its original instead). */
export function projectJsonLd(project: Project, locale: Locale) {
  const url = absoluteUrl({ pathname: "/projects/[slug]", params: { slug: project.slug } }, locale);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareSourceCode",
        name: project.title,
        ...(project.summary ? { description: project.summary } : {}),
        url,
        ...(project.codeUrl ? { codeRepository: project.codeUrl } : {}),
        ...(project.languages.length ? { programmingLanguage: project.languages.map((l) => l.name) } : {}),
        dateModified: project.pushedAt,
        ...(project.forkOf ? { isBasedOn: `https://github.com/${project.forkOf}` } : { author: personRef() }),
      },
      breadcrumb(locale, project.title, url),
    ],
  };
}

/** The contact page. */
export function contactJsonLd(locale: Locale, name: string) {
  const url = absoluteUrl("/contact", locale);
  return {
    "@context": "https://schema.org",
    "@graph": [{ "@type": "ContactPage", name, url, inLanguage: locale, about: personRef() }, breadcrumb(locale, name, url)],
  };
}
