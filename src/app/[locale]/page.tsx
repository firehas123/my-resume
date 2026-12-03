import { About } from "@/components/sections/About";
import { CompanyStrip } from "@/components/sections/CompanyStrip";
import { ContactCall } from "@/components/sections/ContactCall";
import { Education } from "@/components/sections/Education";
import { Experience } from "@/components/sections/Experience";
import { Hero } from "@/components/sections/Hero";
import { Projects } from "@/components/sections/Projects";
import { Skills } from "@/components/sections/Skills";
import { PageTransition } from "@/components/motion/PageTransition";
import { isLocale } from "@/i18n/config";
import { personJsonLd } from "@/lib/jsonLd";

// The home page, sections in order. The header and footer come from layout.tsx.
export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  // "<" escaped so the JSON can never close the script tag.
  const jsonLd = isLocale(locale) ? JSON.stringify(personJsonLd(locale)).replace(/</g, "\\u003c") : null;
  return (
    <PageTransition>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />}
      <Hero />
      <CompanyStrip />
      <About />
      <Experience />
      <Projects />
      <Skills />
      <Education />
      <ContactCall />
    </PageTransition>
  );
}
