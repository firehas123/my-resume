import { getTranslations } from "next-intl/server";
import { Reveal } from "@/components/ui/Reveal";
import { RevealText } from "@/components/motion/RevealText";
import { getProfile } from "@/lib/profile";
import styles from "./LiveWork.module.css";

/**
 * "Live work": my own apps that run today (MHC Labs), each with a screenshot,
 * one line, the stack and the live link. Private tools (url null) are only
 * described, never linked. Data: "liveWork" in profile.json.
 */
export async function LiveWork() {
  const profile = await getProfile();
  const t = await getTranslations("liveWork");
  const live = profile.liveWork.filter((w) => w.url && w.image);
  const described = profile.liveWork.filter((w) => !w.url);
  const host = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return (
    <section
      id="work"
      className={`blend-top ${styles.work}`}
      style={{ "--blend-from": "var(--band-light-bg)" } as React.CSSProperties}
      aria-labelledby="work-title"
    >
      <div className={`container ${styles.inner}`}>
        <div className={styles.head}>
          <p className="eyebrow">{t("eyebrow")}</p>
          <RevealText id="work-title" className="section-title" text={t("title")} />
          <p className={styles.lead}>{t("lead")}</p>
        </div>
        <ul className={styles.grid}>
          {live.map((w, i) => (
            <li key={w.id} className={styles.item}>
              <Reveal delay={Math.min(i, 3) * 0.06} className={styles.card}>
                <a href={w.url!} className={styles.shot} rel="noopener" aria-label={t("open", { name: w.name })}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- small static webp, sized */}
                  <img src={w.image!} alt="" width={960} height={600} loading="lazy" decoding="async" />
                </a>
                <h3 className={styles.name}>
                  <a href={w.url!} rel="noopener">
                    {w.name}
                  </a>
                </h3>
                <p className={styles.summary}>{w.summary}</p>
                <p className={styles.stack}>
                  <span className="visually-hidden">{t("stack")}: </span>
                  {w.stack.join(" · ")}
                </p>
                <p className={styles.url}>{host(w.url!)}</p>
              </Reveal>
            </li>
          ))}
        </ul>
        {described.length > 0 && (
          <div className={styles.private}>
            <h3 className={styles.privateTitle}>{t("privateTitle")}</h3>
            <ul className={styles.privateList}>
              {described.map((w) => (
                <li key={w.id}>
                  <strong>{w.name}</strong> <span className={styles.summary}>{w.summary}</span>
                  <span className={styles.stack}> {w.stack.join(" · ")}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
