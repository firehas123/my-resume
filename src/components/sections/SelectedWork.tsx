import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { RevealText } from "@/components/motion/RevealText";
import { ProjectDiagram } from "@/components/projects/ProjectDiagram";
import { ProjectMedia } from "@/components/projects/ProjectMedia";
import { PillLink } from "@/components/ui/PillLink";
import { ProjectTile } from "@/components/ui/ProjectTile";
import { Reveal } from "@/components/ui/Reveal";
import { Link } from "@/i18n/navigation";
import { featured, getAiProjects, type AiSite } from "@/lib/ai-projects";
import { getProjects, type Project } from "@/lib/projects";
import styles from "./SelectedWork.module.css";

// "Selected work" on the home page: six cards in one grid, mixed on purpose,
// three live apps built with AI coding agents (the first three "featured" in
// ai-projects.json) and three classic projects I coded by hand (the
// "featured" ones in overrides.json). A label on each card says which is which.

type Card = { kind: "ai"; site: AiSite } | { kind: "hand"; project: Project };

/** AI, hand, AI, hand...: so both kinds sit side by side in every row. */
function interleave(ai: AiSite[], hand: Project[]): Card[] {
  const cards: Card[] = [];
  for (let i = 0; i < Math.max(ai.length, hand.length); i++) {
    if (ai[i]) cards.push({ kind: "ai", site: ai[i] });
    if (hand[i]) cards.push({ kind: "hand", project: hand[i] });
  }
  return cards;
}

export async function SelectedWork() {
  const t = await getTranslations("work");
  const tAi = await getTranslations("aiProjects");
  const tNav = await getTranslations("nav");
  const tProjects = await getTranslations("projects");
  const ai = featured(await getAiProjects()).slice(0, 3);
  const all = getProjects(await getLocale());
  const picked = all.filter((p) => p.featured);
  const hand = (picked.length >= 3 ? picked : all).slice(0, 3);
  const cards = interleave(ai, hand);

  return (
    <section id="work" className={styles.work} aria-labelledby="work-title">
      <div className={`container ${styles.inner}`}>
        <div className={styles.head}>
          <p className="eyebrow">{tNav("work")}</p>
          <RevealText id="work-title" className="section-title" text={t("title")} accentFrom={t("title").split(" ").length - 1} accentClassName="accent-italic" />
          <p className={styles.lead}>{t("lead")}</p>
        </div>
        <ul className={styles.grid}>
          {cards.map((card, i) => (
            <li key={card.kind === "ai" ? card.site.id : card.project.slug}>
              <Reveal delay={Math.min(i % 3, 2) * 0.06} className={styles.card}>
                {card.kind === "ai" ? (
                  <>
                    <a href={card.site.url} className={styles.shot} rel="noopener" aria-label={tAi("open", { name: card.site.name })}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- small static webp, sized */}
                      <img src={card.site.image} alt="" width={960} height={600} loading="lazy" decoding="async" />
                    </a>
                    <p className={`${styles.badge} ${styles.ai}`}>{t("aiBuilt")}</p>
                    <h3 className={styles.name}>
                      <a href={card.site.url} rel="noopener">
                        {card.site.name}
                      </a>
                    </h3>
                    <p className={styles.summary}>{card.site.summary}</p>
                    <p className={styles.meta}>
                      <span className="visually-hidden">{tAi("stack")}: </span>
                      {card.site.stack.join(" · ")}
                    </p>
                  </>
                ) : (
                  <>
                    {/* Real captures where there are some (they may play, so not inside a link). */}
                    <div className={styles.shot} data-print="hide">
                      {card.project.media ? (
                        <ProjectMedia media={card.project.media} title={card.project.title} />
                      ) : card.project.image ? (
                        <Image src={card.project.image} alt="" fill sizes="(max-width: 960px) 100vw, 400px" className={styles.cover} />
                      ) : card.project.diagram ? (
                        <ProjectDiagram diagram={card.project.diagram} name={card.project.title} variant="card" />
                      ) : (
                        <ProjectTile name={card.project.slug} />
                      )}
                    </div>
                    <p className={`${styles.badge} ${styles.hand}`}>{t("handBuilt")}</p>
                    <h3 className={styles.name} dir="auto">
                      <Link href={{ pathname: "/projects/[slug]", params: { slug: card.project.slug } }}>{card.project.title}</Link>
                    </h3>
                    {card.project.summary && (
                      <p className={styles.summary} lang={card.project.summaryInEnglish ? "en" : undefined}>
                        {card.project.summary}
                      </p>
                    )}
                    <p className={styles.meta} dir="ltr">
                      {[card.project.type && tProjects(`types.${card.project.type}`), ...card.project.languages.map((l) => l.name)].filter(Boolean).join(" · ")}
                    </p>
                  </>
                )}
              </Reveal>
            </li>
          ))}
        </ul>
        <PillLink href={{ pathname: "/", hash: "projects" }} variant="outline" className={styles.more}>
          {t("seeAll")}
        </PillLink>
      </div>
    </section>
  );
}
