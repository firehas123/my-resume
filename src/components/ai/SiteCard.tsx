import { Reveal } from "@/components/ui/Reveal";
import type { AiSite, PrivateTool } from "@/lib/ai-projects";
import { hostOf } from "../../../scripts/lib/ai-projects.mjs";
import styles from "./SiteCard.module.css";

// The cards for AI-built work, used on the home page and on /ai-projects.
// The labels come in as props, so the cards work wherever they are placed.

/** A live site: screenshot, name, one line, stack, and the link. */
export function SiteCard({ site, index, openLabel, stackLabel }: { site: AiSite; index: number; openLabel: string; stackLabel: string }) {
  return (
    <Reveal delay={Math.min(index % 3, 2) * 0.06} className={styles.card}>
      <a href={site.url} className={styles.shot} rel="noopener" aria-label={openLabel}>
        {/* eslint-disable-next-line @next/next/no-img-element -- small static webp, sized */}
        <img src={site.image} alt="" width={960} height={600} loading="lazy" decoding="async" />
      </a>
      <h3 className={styles.name}>
        <a href={site.url} rel="noopener">
          {site.name}
        </a>
      </h3>
      <p className={styles.summary}>{site.summary}</p>
      <p className={styles.stack}>
        <span className="visually-hidden">{stackLabel}: </span>
        {site.stack.join(" · ")}
      </p>
      <p className={styles.url}>{hostOf(site.url)}</p>
    </Reveal>
  );
}

/** A private tool: described only, never linked. */
export function PrivateCard({ tool, stackLabel }: { tool: PrivateTool; stackLabel: string }) {
  return (
    <div className={styles.privateCard}>
      <h3 className={styles.privateName}>{tool.name}</h3>
      <p className={styles.summary}>{tool.summary}</p>
      <p className={styles.stack}>
        <span className="visually-hidden">{stackLabel}: </span>
        {tool.stack.join(" · ")}
      </p>
    </div>
  );
}
