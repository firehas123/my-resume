import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { ArchitectureDiagram } from "@/components/ai/ArchitectureDiagram";
import { PrivateCard, SiteCard } from "@/components/ai/SiteCard";
import { PageTransition } from "@/components/motion/PageTransition";
import { RevealText } from "@/components/motion/RevealText";
import { getAiProjects } from "@/lib/ai-projects";
import { profileFor } from "@/lib/profile";
import { alternates, clipDescription } from "@/lib/seo";
import styles from "./page.module.css";

// "AI-built projects" (vibe coding): every public site I run, the private
// tools (described, never linked), how the system that builds them is wired
// (interactive diagram), and a few numbers that can be checked.
// All data: src/data/ai-projects.json. Texts: messages -> aiProjects.

export async function generateMetadata({ params }: PageProps<"/[locale]/ai-projects">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "aiProjects" });
  const { name } = profileFor(locale);
  return {
    title: t("metaTitle"),
    description: clipDescription(`${t("metaTitle")}: ${name}. ${t("lead")}`),
    alternates: alternates("/ai-projects", locale),
  };
}

const STEPS = ["describe", "build", "check", "release"] as const;

export default async function AiProjectsPage() {
  const t = await getTranslations("aiProjects");
  const format = await getFormatter();
  const { numbers, sites, privateTools } = await getAiProjects();
  const day = (iso: string) => format.dateTime(new Date(`${iso}T12:00:00Z`), { day: "numeric", month: "long", year: "numeric" });

  // Each number with what it counts; the date they were counted is below.
  const facts = [
    { value: sites.length, label: t("numbers.sites") },
    { value: numbers.tasks, label: t("numbers.tasks", { date: day(numbers.tasksSince) }) },
    { value: numbers.tests, label: t("numbers.tests") },
    { value: privateTools.length, label: t("numbers.private") },
  ];

  return (
    <PageTransition>
      {/* Intro: what this is, said honestly, and the numbers. */}
      <section className={styles.intro} aria-labelledby="ai-title">
        <div className={`container ${styles.introInner}`}>
          <p className="eyebrow">{t("eyebrow")}</p>
          <h1 id="ai-title" className={styles.title}>
            {t.rich("title", { accent: (chunks) => <span className="accent-italic">{chunks}</span> })}
          </h1>
          <p className={styles.lead}>{t("lead")}</p>
          <p className={styles.honest}>{t("honest")}</p>
          <dl className={styles.numbers}>
            {facts.map((fact) => (
              <div key={fact.label} className={styles.number}>
                <dt>{fact.label}</dt>
                <dd>{format.number(fact.value)}</dd>
              </div>
            ))}
          </dl>
          <p className={styles.counted}>{t("countedOn", { date: day(numbers.countedOn) })}</p>
        </div>
      </section>

      {/* The architecture: tap a box to read what it does. */}
      <section className={styles.arch} aria-labelledby="arch-title">
        <div className={`container ${styles.block}`}>
          <div className={styles.head}>
            <p className="eyebrow">{t("archEyebrow")}</p>
            <RevealText id="arch-title" className="section-title" text={t("archTitle")} accentFrom={t("archTitle").split(" ").length - 1} accentClassName="accent-italic" />
            <p className={styles.sectionLead}>{t("archLead")}</p>
          </div>
          <ArchitectureDiagram />

          <h3 className={styles.howTitle}>{t("howTitle")}</h3>
          <ol className={styles.steps}>
            {STEPS.map((step, i) => (
              <li key={step} className={styles.step}>
                <span className={styles.stepNumber} aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h4 className={styles.stepTitle}>{t(`steps.${step}.title`)}</h4>
                <p className={styles.stepText}>{t(`steps.${step}.text`)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Every public site, with a screenshot and the live link. */}
      <section className={styles.sites} aria-labelledby="sites-title">
        <div className={`container ${styles.block}`}>
          <div className={styles.head}>
            <RevealText id="sites-title" className="section-title" text={t("sitesTitle")} accentFrom={t("sitesTitle").split(" ").length - 1} accentClassName="accent-italic" />
            <p className={styles.sectionLead}>{t("sitesLead")}</p>
          </div>
          <ul className={styles.grid}>
            {sites.map((site, i) => (
              <li key={site.id}>
                <SiteCard site={site} index={i} openLabel={t("open", { name: site.name })} stackLabel={t("stack")} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Private tools: only described, they are not reachable from outside. */}
      <section className={styles.private} aria-labelledby="private-title">
        <div className={`container ${styles.block}`}>
          <div className={styles.head}>
            <h2 id="private-title" className={styles.privateTitle}>
              {t("privateTitle")}
            </h2>
            <p className={styles.sectionLead}>{t("privateLead")}</p>
          </div>
          <ul className={styles.grid}>
            {privateTools.map((tool) => (
              <li key={tool.id}>
                <PrivateCard tool={tool} stackLabel={t("stack")} />
              </li>
            ))}
          </ul>
        </div>
      </section>
    </PageTransition>
  );
}
