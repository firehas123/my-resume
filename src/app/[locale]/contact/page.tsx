import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ContactForm } from "@/components/contact/ContactForm";
import { contactSetup } from "@/lib/contact";
import { languageInfo } from "@/i18n/config";
import { contactJsonLd, jsonLdText } from "@/lib/jsonLd";
import { findLink, getProfile, profileFor, visibleLinks } from "@/lib/profile";
import { alternates, clipDescription } from "@/lib/seo";
import { trackName } from "@/lib/stats/track";
import styles from "./page.module.css";
import { PageTransition } from "@/components/motion/PageTransition";

export async function generateMetadata({ params }: PageProps<"/[locale]/contact">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "contact" });
  const { name, title } = profileFor(locale);
  // Who, and what to write about: "Contact: Name, Software engineer. About a role, ..."
  const description = clipDescription(`${t("metaTitle")}: ${name}, ${title}. ${t("lead")}`);
  return { title: t("metaTitle"), description, alternates: alternates("/contact", locale) };
}

/** "https://www.linkedin.com/in/name/" -> "linkedin.com/in/name". */
function shortUrl(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}

/* Single-stroke icons (24px grid, 1.6 stroke), the same line set as the rest of the site. */
function LinkedInIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 19c-4 1.4-4-2-6-2.5M15 21v-3.5a3 3 0 0 0-.9-2.3c3-.3 6-1.5 6-6.5a5 5 0 0 0-1.4-3.5 4.6 4.6 0 0 0-.1-3.5s-1.1-.3-3.6 1.4a12.4 12.4 0 0 0-6.4 0C6.1 1.4 5 1.7 5 1.7a4.6 4.6 0 0 0-.1 3.5A5 5 0 0 0 3.5 8.7c0 5 3 6.2 6 6.5a3 3 0 0 0-.9 2.3V21" />
    </svg>
  );
}

export default async function ContactPage({ params }: PageProps<"/[locale]/contact">) {
  const { locale } = await params;
  const t = await getTranslations("contact");
  const tHero = await getTranslations("hero");
  const profile = await getProfile();
  // Server route with my own hCaptcha keys, or Web3Forms (see lib/contact.ts).
  const setup = contactSetup();
  // "LinkedIn and GitHub" / "LinkedIn und GitHub": joined the way the language joins lists.
  const listParts = new Intl.ListFormat(languageInfo(locale).intl, { type: "conjunction" }).formatToParts(
    visibleLinks.map((link) => link.id),
  );

  return (
    <PageTransition>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(contactJsonLd(locale, t("metaTitle"))) }} />
      <section className={styles.page} aria-labelledby="contact-title">
        {/* Design v3: intro and "elsewhere" on the start side, the form in a
            raised card beside them (below the intro on phones). */}
        <div className={`container ${styles.inner}`}>
          <div className={styles.intro}>
            <p className="eyebrow">{profile.location}</p>
            <h1 id="contact-title" className={styles.title}>
              {t.rich("title", { accent: (chunks) => <span className="accent-italic">{chunks}</span> })}
            </h1>
            <p className={styles.lead}>{t("lead")}</p>
          </div>
          <div className={styles.formWrap}>
            <ContactForm setup={setup} linkedinUrl={findLink("linkedin")?.url} />
          </div>
          <div className={styles.extra}>
            {visibleLinks.length > 0 && (
              <>
                <p className={styles.links}>
                  {/* <links></links> is an empty tag: the function fills in the list of names. */}
                  {t.rich("findMe", {
                    links: () => listParts.map((part, i) => <span key={i}>{part.type === "literal" ? part.value : visibleLinks.find((l) => l.id === part.value)!.label}</span>),
                  })}
                </p>
                {/* Large tap targets: icon, name and the address. */}
                <ul className={styles.elsewhere}>
                  {visibleLinks.map((link) => (
                    <li key={link.id}>
                      <a href={link.url} className={styles.linkCard} target="_blank" rel="noopener noreferrer" data-track={trackName(link.id)} data-press="">
                        <span className={styles.linkIcon} aria-hidden="true">
                          {link.id === "github" ? <GitHubIcon /> : <LinkedInIcon />}
                        </span>
                        <span className={styles.linkText}>
                          <strong>{link.label}</strong>
                          <small>{shortUrl(link.url)}</small>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {profile.availability && (
              <p className={styles.currently}>
                <span className={styles.currentlyLabel}>{tHero("currently")}</span>
                <span>{profile.availability}</span>
              </p>
            )}
          </div>
        </div>
      </section>
    </PageTransition>
  );
}
