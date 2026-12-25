import { About } from "@/components/sections/About";
import { CompanyStrip } from "@/components/sections/CompanyStrip";
import { ContactCall } from "@/components/sections/ContactCall";
import { Education } from "@/components/sections/Education";
import { Experience } from "@/components/sections/Experience";
import { Hero } from "@/components/sections/Hero";
import { HowIBuild } from "@/components/sections/HowIBuild";
import { Projects } from "@/components/sections/Projects";
import { SelectedWork } from "@/components/sections/SelectedWork";
import { Skills } from "@/components/sections/Skills";
import { PageTransition } from "@/components/motion/PageTransition";
import { isLocale } from "@/i18n/config";
import { jsonLdText, personJsonLd } from "@/lib/jsonLd";

// The home page, sections in order (structure decided with Hassan, 25 Dec 2026). The header and footer come from layout.tsx.
export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  const jsonLd = isLocale(locale) ? jsonLdText(personJsonLd(locale)) : null;
  return (
    <PageTransition>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />}
      <Hero />
      <CompanyStrip />
      <Experience />
      <SelectedWork />
      <HowIBuild />
      <Projects />
      <Skills />
      <About />
      {/* Degrees, certificates and languages, right under About. */}
      <Education />
      <ContactCall />
    </PageTransition>
  );
}
