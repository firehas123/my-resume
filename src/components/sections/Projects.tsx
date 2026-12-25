import { getLocale, getTranslations } from "next-intl/server";
import { findLink } from "@/lib/profile";
import { getProjects, PROJECT_TYPES, STORES } from "@/lib/projects";
import { PillLink } from "@/components/ui/PillLink";
import { ProjectTabs, type ProjectCardData } from "./ProjectTabs";
import styles from "./Projects.module.css";
import { RevealText } from "@/components/motion/RevealText";

export async function Projects() {
  const t = await getTranslations("projects");
  const tNav = await getTranslations("nav");
  const all = getProjects(await getLocale());
  // Plain objects only: this data is handed to a client component.
  const projects: ProjectCardData[] = all.map((p) => ({
    slug: p.slug,
    title: p.title,
    summary: p.summary,
    summaryInEnglish: p.summaryInEnglish,
    group: p.group,
    languages: p.languages.map((l) => l.name),
    isFork: p.forkOf !== null,
    codeUrl: p.codeUrl,
    demoUrl: p.demoUrl,
    image: p.image,
    media: p.media,
    diagram: p.diagram,
    type: p.type,
    built: p.built,
    builtInEnglish: p.builtInEnglish,
    studio: p.studio,
    platforms: p.platforms,
    stores: p.stores.map((s) => ({ id: s.id, name: STORES[s.id], url: s.url })),
  }));
  const github = findLink("github");
  // Filter chips: "All", then every type that has projects (fixed order from PROJECT_TYPES).
  const filters = ["all", ...PROJECT_TYPES.filter((type) => all.some((p) => p.type === type))];

  const heading = (
    <div className="section-head">
      <p className="eyebrow">{tNav("projects")}</p>
      <RevealText id="projects-title" className="section-title" text={t("title")} accentFrom={t("title").split(" ").length - 1} accentClassName="accent-italic" />
      <p className={styles.lead}>
        {t("lead")}{" "}
        <PillLink href="/ai-projects" variant="link" className={styles.aiLink}>
          {t("aiPage")}
        </PillLink>
      </p>
    </div>
  );

  return (
    <section
      id="projects"
      className={styles.projects}
      aria-labelledby="projects-title"
    >
      <div className={`container ${styles.inner}`}>
        {projects.length > 0 ? (
          <ProjectTabs projects={projects} groups={filters} heading={heading} githubUrl={github?.url} />
        ) : (
          <>
            {heading}
            <p className={styles.empty}>
              {t("empty")}
              {github && (
                <>
                  {" "}
                  {t.rich("emptyGithub", { link: (chunks) => <a href={github.url}>{chunks}</a> })}
                </>
              )}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
