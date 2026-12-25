import { getTranslations } from "next-intl/server";
import { ArchitectureDiagram } from "@/components/ai/ArchitectureDiagram";
import { RevealText } from "@/components/motion/RevealText";
import { PillLink } from "@/components/ui/PillLink";
import styles from "./HowIBuild.module.css";

// "How I build with AI" (home): one paragraph and the architecture diagram in
// its compact form (same drawing and flowing dots, not clickable). The link
// opens the full step-by-step view on /ai-projects.
export async function HowIBuild() {
  const t = await getTranslations("build");
  return (
    <section id="build" className={styles.build} aria-labelledby="build-title">
      <div className={`container ${styles.inner}`}>
        <div className={styles.head}>
          <RevealText id="build-title" className="section-title" text={t("title")} accentFrom={t("title").split(" ").length - 1} accentClassName="accent-italic" />
          <p className={styles.lead}>{t("lead")}</p>
          <PillLink href={{ pathname: "/ai-projects", hash: "architecture" }} variant="link" className={styles.more}>
            {t("more")}
          </PillLink>
        </div>
        <div className={styles.diagram}>
          <ArchitectureDiagram compact />
        </div>
      </div>
    </section>
  );
}
