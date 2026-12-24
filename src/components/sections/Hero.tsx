import { getLocale, getTranslations } from "next-intl/server";
import { languageInfo } from "@/i18n/config";
import { CvDownload } from "@/components/ui/CvDownload";
import { PillLink } from "@/components/ui/PillLink";
import { DownloadIcon } from "@/components/ui/icons";
import { ScrollEaseBack } from "@/components/motion/ScrollEaseBack";
import { HeroDotField } from "./HeroDotField";
import { StatusLine } from "./StatusLine";
import { cvFiles, universityCv } from "@/lib/cv";
import { getProfile, type Profile } from "@/lib/profile";
import styles from "./Hero.module.css";

/**
 * The status line, before and after the current job ends:
 * "Working student at Zertificon · M.Sc. AI at FAU" while the job runs, then
 * "M.Sc. AI at FAU · open to work" from the day after its `lastDay`
 * (profile.json). English job titles are written in Title Case, so in the
 * middle of the line they are lowered ("lowerRoles" in languages.json).
 */
function statusLines(profile: Profile, t: (key: string, values?: Record<string, string>) => string, lowerRoles: boolean) {
  const thisMonth = new Date().toISOString().slice(0, 7);
  // The current job: no end date, or an end month that has not passed yet.
  const job = profile.experience.find((j) => j.end === null || (/^\d{4}-\d{2}$/.test(j.end ?? "") && (j.end as string) >= thisMonth));
  const study = profile.education.find((e) => e.end === "present");
  const studyText = study ? (study.short ?? study.degree) : null;
  const before: string[] = [];
  if (job) {
    const role = lowerRoles ? `${job.role[0]}${job.role.slice(1).toLowerCase()}` : job.role;
    before.push(t("statusJob", { role, company: job.company }));
  }
  if (studyText) before.push(studyText);
  const after = [...(studyText ? [studyText] : []), t("openToWork")];
  // The day after the last working day, "YYYY-MM-DD".
  const switchOn = job?.lastDay ? new Date(Date.parse(`${job.lastDay}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10) : null;
  const today = new Date().toISOString().slice(0, 10);
  return { before, after, switchOn, switchedAtBuild: !job || (switchOn !== null && today >= switchOn) };
}

export async function Hero() {
  const profile = await getProfile();
  const t = await getTranslations("hero");
  const locale = await getLocale();
  const cv = await cvFiles(locale);
  const university = await universityCv();
  const tCv = await getTranslations("cv");
  const [lineOne, lineTwo] = profile.intro.headline;
  return (
    <section id="top" className={styles.hero} aria-labelledby="hero-title">
      <HeroDotField className={styles.dots} />
      <div className={`container ${styles.inner}`}>
        <ScrollEaseBack className={styles.text}>
          <StatusLine {...statusLines(profile, t, languageInfo(locale).lowerRoles)} />
          <p className={styles.location}>{profile.location}</p>
          <h1 id="hero-title" className={styles.title}>
            <span className={styles.line}>{lineOne}</span>
            <span className={`${styles.line} accent-italic`}>{lineTwo}</span>
          </h1>
          <p className={styles.pitch}>{profile.intro.pitch}</p>
          {/* "Currently": studies, then when and where I can start. */}
          <p className={styles.currently}>
            <span className={styles.currentlyLabel}>{t("currently")}</span>
            <span>{profile.availability}</span>
          </p>
          <div className={styles.buttons} data-print="hide">
            {/* One clear call to action: the industry CV (in the page's
                language, others in its menu). The university CV (English
                only) is a quieter link next to it. */}
            <CvDownload {...cv} icon magnetic variant="accent" label={tCv("forIndustry")} />
            <PillLink href={university.href} download={university.fileName} track={university.track} variant="link" className={styles.secondary} linkProps={{ hrefLang: "en" }}>
              <DownloadIcon nudge />
              {tCv("forUniversity")}
            </PillLink>
          </div>
        </ScrollEaseBack>
      </div>
    </section>
  );
}
