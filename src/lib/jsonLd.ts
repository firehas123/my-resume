// Structured data (schema.org JSON-LD) for search engines: who the site is
// about. Built from profile.json only, so it never says more than the page.
// No email, phone or street address (see CLAUDE.md).

import type { Locale } from "@/i18n/config";
import { profileFor } from "./profile";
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
