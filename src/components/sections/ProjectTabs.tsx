"use client";

import { DURATION, EASE_OUT } from "@/lib/motion";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { motion, useReducedMotion } from "motion/react";
import { useId, useState, useSyncExternalStore, ViewTransition } from "react";
import { TiltCard } from "@/components/motion/TiltCard";
import { ProjectTile } from "@/components/ui/ProjectTile";
import { ProjectDiagram } from "@/components/projects/ProjectDiagram";
import { ProjectMedia } from "@/components/projects/ProjectMedia";
import type { Diagram } from "@/lib/diagrams";
import type { ProjectMedia as Media } from "@/lib/projectMedia";
import { PlatformMarks, type PlatformMark } from "@/components/ui/PlatformMarks";
import { Reveal } from "@/components/ui/Reveal";
import styles from "./Projects.module.css";

export type ProjectCardData = {
  slug: string;
  title: string;
  summary: string;
  /** The summary is shown in English because this language has none yet. */
  summaryInEnglish: boolean;
  group: string; // its language group (kept for the data; the filter uses `type`)
  languages: string[]; // top languages, largest first
  isFork: boolean;
  codeUrl: string;
  demoUrl: string | null;
  image: string | null;
  media: Media | null; // real captures (npm run capture); wins over `image`
  diagram: Diagram | null; // flow diagram: in "Details", or the media when nothing was captured
  type: string | null; // card type chip, e.g. "web" (see PROJECT_TYPES)
  built: string; // one line "what I built / learned"; may be ""
  builtInEnglish: boolean;
  studio: string | null; // shown as "by <studio>"
  platforms: PlatformMark[];
  stores: { id: string; name: string; url: string }[];
};

type ProjectTabsProps = {
  projects: ProjectCardData[];
  /** The filter chips: "all", then each project type that has projects, in display order. */
  groups: string[];
  heading: React.ReactNode;
  githubUrl?: string;
};

function subscribeToHistory(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
}

function readTabParam(): string | null {
  return new URLSearchParams(window.location.search).get("type");
}

// Tab change: the cards cross-fade in, one shortly after another.
const GRID = { show: { transition: { staggerChildren: 0.05 } } };
const CELL = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: DURATION.standard, ease: EASE_OUT } },
};

// How many cards a tab shows before "Show all".
const INITIAL_COUNT = 6;

/** Chip names: "All", or the translated project type ("Web app", "Game"...). */
function useGroupName() {
  const t = useTranslations("projects");
  return (type: string) => (type === "all" ? t("all") : t(`types.${type}`));
}

export function ProjectTabs({ projects, groups, heading, githubUrl }: ProjectTabsProps) {
  const t = useTranslations("projects");
  const groupName = useGroupName();
  // The selected chip lives in the address (?type=web), so coming back to the
  // home page (back button or "All projects") restores it. Read after
  // hydration; the server always renders the first chip ("All").
  const tabFromUrl = useSyncExternalStore(subscribeToHistory, readTabParam, () => null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [switched, setSwitched] = useState(false);
  const reduceMotion = useReducedMotion();
  const active = chosen ?? (tabFromUrl && groups.includes(tabFromUrl) ? tabFromUrl : groups[0]);
  const [showAll, setShowAll] = useState(false);

  const inGroup = active === "all" ? projects : projects.filter((p) => p.type === active);
  const visible = showAll ? inGroup : inGroup.slice(0, INITIAL_COUNT);

  function selectGroup(group: string) {
    setSwitched(true);
    setChosen(group);
    setShowAll(false);
    const url = new URL(window.location.href);
    url.searchParams.delete("tab"); // the old language tabs
    if (group === "all") url.searchParams.delete("type");
    else url.searchParams.set("type", group);
    window.history.replaceState(window.history.state, "", url);
  }

  return (
    <>
      <Reveal className={styles.header}>
        {heading}
        <div className={styles.tabs} role="group" aria-label={t("filterLabel")} data-print="hide">
          {groups.map((group) => (
            <button
              key={group}
              type="button"
              className={styles.tab}
              aria-pressed={group === active}
              onClick={() => selectGroup(group)}
            >
              {/* One highlight shared by all tabs: it slides from the old tab to the new one. */}
              {group === active && (
                <motion.span
                  layoutId="project-tab-highlight"
                  className={styles.tabHighlight}
                  transition={{ duration: DURATION.standard, ease: EASE_OUT }}
                  aria-hidden="true"
                />
              )}
              <span className={styles.tabLabel}>{groupName(group)}</span>
            </button>
          ))}
        </div>
      </Reveal>

      {/* Announces the result of a filter change to screen readers. */}
      <p className="visually-hidden" aria-live="polite">
        {active === "all" ? t("countAll", { count: inGroup.length }) : t("count", { count: inGroup.length, group: groupName(active) })}
      </p>

      {/* `key` re-mounts the grid when the tab changes; the new cards then
          cross-fade in with a short stagger. Never on the first render, so the
          cards are always in the server HTML and visible without JavaScript. */}
      <motion.div
        key={active}
        className={styles.grid}
        variants={GRID}
        initial={switched && !reduceMotion ? "hidden" : false}
        animate="show"
      >
        {visible.map((project) => (
          <motion.div key={project.slug} className={styles.cell} variants={CELL}>
            <ProjectCard project={project} />
          </motion.div>
        ))}
      </motion.div>

      <div className={styles.footer}>
        {inGroup.length > INITIAL_COUNT && (
          <button type="button" className={styles.more} onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
            {showAll ? t("showFewer") : active === "all" ? t("showAllAny", { count: inGroup.length }) : t("showAll", { count: inGroup.length, group: groupName(active) })}
          </button>
        )}
        {githubUrl && (
          <a href={githubUrl} className={`u-link ${styles.moreLink}`} target="_blank" rel="noopener noreferrer">
            {t("allRepos")}
          </a>
        )}
      </div>
    </>
  );
}

function ProjectCard({ project }: { project: ProjectCardData }) {
  const t = useTranslations("projects");
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  // The flow diagram is the media only when nothing could be captured;
  // otherwise it moves into "Details".
  const diagramInDetails = Boolean((project.media || project.image) && project.diagram);
  return (
    <TiltCard className={styles.card}>
      {/* Shared with the project page: the media grows into its hero. */}
      <ViewTransition name={`project-media-${project.slug}`} share="morph" default="none">
        <div className={styles.media} data-print="hide">
          {project.media ? (
            <ProjectMedia media={project.media} title={project.title} />
          ) : project.image ? (
            <Image src={project.image} alt="" fill sizes="(max-width: 960px) 100vw, 540px" className={styles.mediaImage} />
          ) : project.diagram ? (
            <ProjectDiagram diagram={project.diagram} name={project.title} variant="card" />
          ) : (
            <ProjectTile name={project.slug} />
          )}
        </div>
      </ViewTransition>
      <div className={styles.body}>
        {project.type && <p className={styles.type}>{t(`types.${project.type}`)}</p>}
        <ViewTransition name={`project-title-${project.slug}`} share="morph" default="none">
          {/* Repo names keep their own direction, also in right-to-left languages. */}
          <h3 className={styles.title} dir="auto">
            {project.title}
          </h3>
        </ViewTransition>
        {project.studio && <p className={styles.byline}>{t("by", { studio: project.studio })}</p>}
        {project.summary && (
          <p className={styles.summary}>
            <span lang={project.summaryInEnglish ? "en" : undefined}>{project.summary}</span>
            {project.summaryInEnglish && <span className="lang-note">{tCommon("inEnglish")}</span>}
          </p>
        )}
        {project.built && (
          <p className={styles.built}>
            <span className={styles.builtLabel}>{t("builtLabel")}</span>{" "}
            <span lang={project.builtInEnglish ? "en" : undefined}>{project.built}</span>
          </p>
        )}
        {(project.isFork || project.languages.length > 0) && (
          <ul className={styles.languageTags} aria-label={t("labels")}>
            {project.isFork && <li className={styles.forkTag}>{t("fork")}</li>}
            {project.languages.map((name) => (
              <li key={name} dir="ltr">
                {name}
              </li>
            ))}
          </ul>
        )}
        <PlatformMarks platforms={project.platforms} label={t("platforms")} />
        <div className={styles.links}>
          {project.demoUrl && (
            <a href={project.demoUrl} className="u-link" target="_blank" rel="noopener noreferrer">
              {t("liveDemo")}
              <span className="visually-hidden"> {t("liveDemoHidden", { title: project.title })}</span>
            </a>
          )}
          {project.stores.map((store) => (
            <a key={store.id} href={store.url} className="u-link" target="_blank" rel="noopener noreferrer">
              {store.name}
              <span className="visually-hidden"> {t("storeHidden", { title: project.title })}</span>
            </a>
          ))}
          <a href={project.codeUrl} className="u-link" target="_blank" rel="noopener noreferrer">
            {t("code")}
            <span className="visually-hidden"> {t("codeHidden", { title: project.title })}</span>
          </a>
          {diagramInDetails ? (
            <button type="button" className={`u-link ${styles.detailsToggle}`} aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen((v) => !v)}>
              {t("details")}
              <span className="visually-hidden"> {t("detailsHidden", { title: project.title })}</span>
              <span className={styles.chevron} aria-hidden="true" />
            </button>
          ) : (
            <Link href={{ pathname: "/projects/[slug]", params: { slug: project.slug } }} className="u-link">
              {t("details")}
              <span className="visually-hidden"> {t("detailsHidden", { title: project.title })}</span>
            </Link>
          )}
        </div>
        {diagramInDetails && (
          <div id={detailsId} className={styles.details} hidden={!open}>
            {open && project.diagram && (
              <figure className={styles.detailsDiagram}>
                <figcaption className={styles.detailsTitle}>{t("howBuilt")}</figcaption>
                <ProjectDiagram diagram={project.diagram} name={project.title} />
              </figure>
            )}
            <Link href={{ pathname: "/projects/[slug]", params: { slug: project.slug } }} className="u-link">
              {t("projectPage")}
              <span className="visually-hidden"> {t("detailsHidden", { title: project.title })}</span>
            </Link>
          </div>
        )}
      </div>
    </TiltCard>
  );
}
