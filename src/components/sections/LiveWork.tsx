import { getTranslations } from "next-intl/server";
import { RevealText } from "@/components/motion/RevealText";
import { SiteCard } from "@/components/ai/SiteCard";
import { PillLink } from "@/components/ui/PillLink";
import { featured, getAiProjects } from "@/lib/ai-projects";
import styles from "./LiveWork.module.css";

/**
 * Home page teaser for my AI-built projects: the six "featured" sites from
 * ai-projects.json, an honest line on how they are made, and a link to the
 * full page (/ai-projects) with every site, the private tools and the
 * architecture diagram.
 */
export async function LiveWork() {
  const projects = await getAiProjects();
  const t = await getTranslations("liveWork");
  const sites = featured(projects);
  return (
    <section id="work" className={styles.work} aria-labelledby="work-title">
      <div className={`container ${styles.inner}`}>
        <div className={styles.head}>
          <p className="eyebrow">{t("eyebrow")}</p>
          <RevealText id="work-title" className="section-title" text={t("title")} accentFrom={t("title").split(" ").length - 1} accentClassName="accent-italic" />
          <p className={styles.lead}>{t("lead")}</p>
        </div>
        <ul className={styles.grid}>
          {sites.map((site, i) => (
            <li key={site.id}>
              <SiteCard site={site} index={i} openLabel={t("open", { name: site.name })} stackLabel={t("stack")} />
            </li>
          ))}
        </ul>
        <PillLink href="/ai-projects" variant="outline" className={styles.more}>
          {t("all", { count: projects.sites.length })}
        </PillLink>
      </div>
    </section>
  );
}
