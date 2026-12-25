import { getLocale, getTranslations } from "next-intl/server";
import { Reveal } from "@/components/ui/Reveal";
import { languageInfo } from "@/i18n/config";
import { formatDuration, formatMonth, formatRange } from "@/lib/dates";
import { getProfile } from "@/lib/profile";
import styles from "./Experience.module.css";
import { RevealText } from "@/components/motion/RevealText";
import { Timeline } from "@/components/motion/Timeline";
import { highlightPlan, markTerms } from "../../../scripts/lib/stack.mjs";

/** A text with the given stack terms in bold (first mention in the job; see
 * scripts/lib/stack.mjs). Design v3: bold only, no colours, because the
 * colours carried no meaning on the page. */
function Marked({ text, terms }: { text: string; terms: string[] }) {
  if (!terms.length) return text;
  return markTerms(text, terms).map((piece, i) => (piece.mark ? <strong key={i}>{piece.text}</strong> : piece.text));
}

/** True when an end month ("2027-01") lies after the month the page was built. */
function endsLater(end: string | null | undefined, now = new Date()): end is string {
  return typeof end === "string" && /^\d{4}-\d{2}$/.test(end) && end > now.toISOString().slice(0, 7);
}

/** How many highlights each job shows without opening "Show details". */
const IMPACT_LINES = 3;

// Experience as a timeline (design v3): each job shows its dates, company,
// role and its first three highlights (impact lines); "Show details" opens
// its tech stack and any further highlights.
export async function Experience() {
  const profile = await getProfile();
  const t = await getTranslations("experience");
  const tNav = await getTranslations("nav");
  const tDates = await getTranslations("dates");
  const { intl } = languageInfo(await getLocale());
  return (
    <section id="experience" className={styles.experience} aria-labelledby="experience-title">
      <div className={`container ${styles.inner}`}>
        <div className={styles.heading}>
          <p className="eyebrow">{tNav("experience")}</p>
          <RevealText id="experience-title" className="section-title" text={t("title")} accentFrom={t("title").split(" ").length - 1} accentClassName="accent-italic" />
        </div>
        <Timeline className={styles.timeline} lineClassName={styles.line} progressClassName={styles.lineProgress}>
          {profile.experience.map((job, i) => {
            // Stack terms to mark: plan[0] for the summary, plan[1...] for the bullets.
            const plan = highlightPlan([job.summary, ...job.highlights], job.stack);
            // A contract that ends after today (Zertificon until Jan 2027) reads
            // "Dec 2024 to present · 2 yrs 1 mo · contract to Jan 2027": the length
            // only counts months that have happened.
            const later = endsLater(job.end);
            const meta = [
              job.period ?? (job.start && formatRange(job.start, later ? null : (job.end ?? null), intl, tDates)),
              job.start && !job.period && formatDuration(job.start, later ? null : (job.end ?? null), intl, tDates),
              later && tDates("contractTo", { end: formatMonth(job.end as string, intl) }),
              job.city,
            ]
              .filter(Boolean)
              .join(" · ");
            const impact = job.highlights.slice(0, IMPACT_LINES);
            const rest = job.highlights.slice(IMPACT_LINES);
            const hasMore = rest.length > 0 || (job.stack?.length ?? 0) > 0;
            return (
              <Reveal key={job.company} className={styles.item} delay={0.1 + Math.min(i, 3) * 0.05}>
                <span className={styles.dot} data-job="" aria-hidden="true" />
                <p className={styles.meta}>{meta}</p>
                <h3 className={styles.company}>{job.company}</h3>
                <p className={styles.role}>{job.role}</p>
                {/* Two or three impact lines, always visible; the rest is in "Show details". */}
                {impact.length > 0 ? (
                  <ul className={styles.impact}>
                    {impact.map((line, j) => (
                      <li key={line}>
                        <Marked text={line} terms={plan[j + 1]} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles.summary}>
                    <Marked text={job.summary} terms={plan[0]} />
                  </p>
                )}
                {job.stack?.length ? (
                  // Printed pages show the stack as a plain line (details stay closed in print).
                  <p className={styles.printStack}>{job.stack.join(" · ")}</p>
                ) : null}
                {hasMore && (
                  <details className={styles.details} data-print="hide">
                    {/* Native <details>: works and is readable without JavaScript;
                        the height animation is pure CSS where supported. */}
                    <summary>
                      <span className={styles.showLabel}>{t("showDetails")}</span>
                      <span className={styles.hideLabel}>{t("hideDetails")}</span>
                    </summary>
                    <div className={styles.more}>
                      {job.stack?.length ? (
                        // The same stack as in the CV. Real text, read out as a list.
                        <ul className={styles.stack} aria-label={t("stack")}>
                          {job.stack.map((name) => (
                            <li key={name} className="chip">
                              {name}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {rest.length > 0 && (
                        <ul className={styles.highlights}>
                          {rest.map((line, j) => (
                            <li key={line}>
                              <Marked text={line} terms={plan[j + 1 + IMPACT_LINES]} />
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </details>
                )}
              </Reveal>
            );
          })}
        </Timeline>
      </div>
    </section>
  );
}
