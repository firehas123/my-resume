import { getTranslations } from "next-intl/server";
import { findCompanyLogo } from "@/lib/logos";
import { Reveal } from "@/components/ui/Reveal";
import { getProfile } from "@/lib/profile";
import styles from "./CompanyStrip.module.css";

// "Companies I've worked with": one calm, still row of the companies' own
// logos in their brand colours (official files, see public/logos/SOURCES.md).
// Each logo sits on a small light chip, so the colours stay readable in the
// dark theme too. Only a logo without the name in it (i2c) gets a caption.
// Four logos fit in one row on a desktop and in two rows on a phone, so
// nothing moves and nothing is cut at the edges.
export async function CompanyStrip() {
  const t = await getTranslations("companies");
  const profile = await getProfile();

  return (
    <section className={styles.strip} aria-labelledby="companies-title" data-print="hide">
      <Reveal>
        <div className="container">
          <h2 id="companies-title" className={styles.label}>
            {t("title")}
          </h2>
          <ul className={styles.list}>
            {profile.companies.map((company) => {
              const logo = findCompanyLogo(company.logo);
              return (
                <li key={company.name} className={styles.chip}>
                  {logo ? (
                    <>
                      {/* A plain <img>: small local files (SVGs are not run
                          through Next's image optimiser). The alt text is the
                          name, unless the name is written next to it. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={logo}
                        alt={company.showName ? "" : company.name}
                        className={styles.logo}
                        style={{ "--letter-ratio": company.letterRatio } as React.CSSProperties}
                      />
                      {company.showName && <span className={styles.name}>{company.name}</span>}
                    </>
                  ) : (
                    <span className={styles.name}>{company.name}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </Reveal>
    </section>
  );
}
