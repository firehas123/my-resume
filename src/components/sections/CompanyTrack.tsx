"use client";

import { useEffect, useRef } from "react";
import { usePushField } from "@/hooks/usePushField";
import styles from "./CompanyStrip.module.css";

export type StripCompany = {
  name: string;
  /** The official logo (for light backgrounds); null: the name as text. */
  logo: string | null;
  /** The official logo for dark backgrounds; null: the normal logo is used in both themes. */
  logoDark: string | null;
  /** The company publishes no logo for dark backgrounds: the dark theme shows only the name. */
  nameOnlyInDark: boolean;
  /** Only i2c: its logo does not contain the name, so the name is written next to it. */
  showName: boolean;
  letterRatio: number;
};

// Identical copies of the list sit side by side in the track. The track
// slides left by exactly one copy and starts again, which looks like one
// endless line with no jump. Four copies cover screens up to ~3800px wide.
// If you change this number, also change the -25% (= 100% / 4) in the CSS.
const COPIES = 4;

function CompanyList({ companies, hidden }: { companies: StripCompany[]; hidden: boolean }) {
  return (
    <ul className={styles.list} aria-hidden={hidden || undefined}>
      {companies.map((company) => {
        // The name is the accessible label, unless it is written next to the logo
        // (then the picture is decorative). Repeat copies are hidden from screen readers.
        const alt = hidden || company.showName ? "" : company.name;
        const ratio = { "--letter-ratio": company.letterRatio } as React.CSSProperties;
        // In the dark theme: the dark-background logo if there is one, or only
        // the name when the company publishes no such logo (i2c).
        const lightClass = company.logoDark || company.nameOnlyInDark ? styles.lightOnly : "";
        return (
          // The <li> rolls with the track (CSS animation); the inner <span> is
          // pushed by the cursor (its own transform), so the two never fight.
          <li key={company.name} className={styles.slot} data-push-anchor="">
            <span className={styles.item} data-push-item="">
              {company.logo ? (
                <>
                  {/* Plain <img>: small local files in their own colours, untouched
                      (SVGs are not run through Next's image optimiser). */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={company.logo} alt={alt} className={`${styles.logo} ${lightClass}`} style={ratio} draggable={false} />
                  {company.logoDark && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={company.logoDark} alt={alt} className={`${styles.logo} ${styles.darkOnly}`} style={ratio} draggable={false} />
                  )}
                  {company.showName && <span className={styles.name}>{company.name}</span>}
                </>
              ) : (
                <span className={styles.wordmark}>{company.name}</span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// The strip rolls slowly from right to left (left to right in Arabic). Each
// logo is pushed gently away from a nearby cursor and floats back; on phones a
// tap sends a small ripple and a finger can drag the strip back and forth.
// With "prefers-reduced-motion" there is no rolling, no push and no drag.
export function CompanyTrack({ companies }: { companies: StripCompany[] }) {
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);

  usePushField(viewport, {
    radius: 150,
    strength: 14,
    coupling: 0.25,
    drift: 0,
    pointerScope: "window",
    ripple: true,
    movingAnchors: true,
  });

  // Touch drag: while a finger moves sideways, the rolling animation is paused
  // and scrubbed (its clock moved by the distance dragged), then it rolls on
  // from there. Vertical swipes still scroll the page (touch-action: pan-y).
  useEffect(() => {
    const view = viewport.current;
    const strip = track.current;
    if (!view || !strip) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let startX = 0;
    let startTime = 0;
    let dragging: Animation | null = null;

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return; // the cursor push is the mouse's effect
      const animation = strip.getAnimations()[0];
      if (!animation) return;
      dragging = animation;
      startX = e.clientX;
      startTime = Number(animation.currentTime ?? 0);
      animation.pause();
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const duration = Number(dragging.effect?.getComputedTiming().duration ?? 1);
      const copyWidth = strip.scrollWidth / COPIES; // one loop moves the track by one copy
      const dir = getComputedStyle(strip).direction === "rtl" ? -1 : 1;
      // Finger moves right -> logos move right -> the animation goes back in time.
      const shift = (-(e.clientX - startX) * dir * duration) / copyWidth;
      dragging.currentTime = (((startTime + shift) % duration) + duration) % duration;
    };
    const onUp = () => {
      dragging?.play();
      dragging = null;
    };

    view.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      view.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  return (
    <div ref={viewport} className={styles.viewport}>
      <div ref={track} className={styles.track}>
        {Array.from({ length: COPIES }, (_, i) => (
          // Only the first copy is read by screen readers.
          <CompanyList key={i} companies={companies} hidden={i > 0} />
        ))}
      </div>
    </div>
  );
}
