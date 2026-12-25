import { getTranslations } from "next-intl/server";
import { PipelineFlow } from "@/components/build/PipelineFlow";
import { RevealText } from "@/components/motion/RevealText";
import { PillLink } from "@/components/ui/PillLink";
import styles from "./HowIBuild.module.css";

/** The six steps of the compact pipeline, in order (texts: messages -> build.steps). */
const STEPS = ["idea", "plan", "agent", "tests", "live", "monitoring"] as const;

// "How I build with AI" (home): one paragraph and the compact animated
// pipeline, in plain words. The full 12-step diagram is on /ai-projects.
// General process only: no tool names, machines, networks or addresses.
export async function HowIBuild() {
  const t = await getTranslations("build");
  const steps = STEPS.map((id) => ({ id, name: t(`steps.${id}.name`), text: t(`steps.${id}.text`) }));
  return (
    <section id="build" className={styles.build} aria-labelledby="build-title">
      <div className={`container ${styles.inner}`}>
        <div className={styles.head}>
          <RevealText id="build-title" className="section-title" text={t("title")} accentFrom={t("title").split(" ").length - 1} accentClassName="accent-italic" />
          <p className={styles.lead}>{t("lead")}</p>
        </div>
        <PipelineFlow steps={steps} label={t("label")} />
        <PillLink href={{ pathname: "/ai-projects", hash: "architecture" }} variant="link" className={styles.more}>
          {t("more")}
        </PillLink>
      </div>
    </section>
  );
}
