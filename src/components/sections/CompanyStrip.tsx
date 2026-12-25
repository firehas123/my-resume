import { getTranslations } from "next-intl/server";
import { findCompanyLogo } from "@/lib/logos";
import { getProfile } from "@/lib/profile";
import { CompanyTrack, type StripCompany } from "./CompanyTrack";
import styles from "./CompanyStrip.module.css";

// "Companies I've worked with": the companies' official logos in their own
// colours (public/logos/SOURCES.md), rolling slowly across the page. Server
// part: finds the logo files at build time and hands plain data to the
// rolling, cursor-reactive track (CompanyTrack.tsx).
export async function CompanyStrip() {
  const t = await getTranslations("companies");
  const profile = await getProfile();
  const companies: StripCompany[] = profile.companies.map((company) => ({
    name: company.name,
    logo: findCompanyLogo(company.logo),
    logoDark: company.logoDark ? findCompanyLogo(company.logoDark) : null,
    nameOnlyInDark: company.logoDark === null,
    showName: company.showName === true,
    letterRatio: company.letterRatio,
  }));

  return (
    <section className={styles.strip} aria-labelledby="companies-title" data-print="hide">
      <div className="container">
        <h2 id="companies-title" className={styles.label}>
          {t("title")}
        </h2>
      </div>
      <CompanyTrack companies={companies} />
    </section>
  );
}
