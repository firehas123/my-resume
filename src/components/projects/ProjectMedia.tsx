"use client";

// The media area of a project card (and of the project page): real captures
// from public/projects/<repo>/ (made by `npm run capture`), each shown in a
// frame that fits the kind of project: a browser window, a desktop window, a
// terminal, a phone, a page stack, a figure, a before/after slider or a flow.
//
// Motion rules:
// - Clips load only when they are about to play (preload="none").
// - Desktop with a mouse: the clip plays while the pointer is on the card.
//   Phones and the project page: it plays while it is on screen.
// - Off screen everything pauses; with prefers-reduced-motion only stills show.

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { useInView } from "@/hooks/useInView";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { Clip, ProjectMedia as Media, Still } from "@/lib/projectMedia";
import styles from "./ProjectMedia.module.css";

type Variant = "card" | "page";

type Props = {
  media: Media;
  title: string;
  variant?: Variant;
};

export function ProjectMedia({ media, title, variant = "card" }: Props) {
  const t = useTranslations("projects.media");
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, 0.5);
  const reduceMotion = useReducedMotion() ?? false;
  const hoverDevice = useMediaQuery("(hover: hover) and (pointer: fine)");
  const hovered = useCardHover(ref, variant === "card" && hoverDevice);
  // Clips: on hover for mouse users on cards, else while on screen.
  const playClip = !reduceMotion && inView && (variant === "page" || !hoverDevice || hovered);
  // Small CSS/SVG animations (terminal, flow, message dot) run while on screen.
  const animate = !reduceMotion && inView;
  const sizes = variant === "card" ? "(max-width: 960px) 100vw, 560px" : "(max-width: 1120px) 100vw, 1072px";

  let content: React.ReactNode;
  let label: string;
  switch (media.kind) {
    case "browser":
    case "game":
      label = t("browserAlt", { title });
      content = <BrowserFrame desktop={media.desktop} phone={media.phone} clip={media.clip} play={playClip} sizes={sizes} />;
      break;
    case "window":
      label = t("windowAlt", { title, windows: media.windows.map((w) => w.title).join(", ") });
      content = <Windows windows={media.windows} animate={animate} pair={media.windows.length === 2} />;
      break;
    case "terminal":
      label = t("terminalAlt", { title });
      content = <Terminal terminal={media.terminal} animate={animate} />;
      break;
    case "layout":
      label = t("layoutAlt", { title });
      content = (
        <>
          <PhoneFrame still={media.layout} sizes="240px" />
          <span className={styles.badge}>{t("layoutPreview")}</span>
        </>
      );
      break;
    case "pages":
      label = t("pagesAlt", { title });
      content = <Pages pages={media.pages} sizes={sizes} />;
      break;
    case "figure":
      label = t("figureAlt", { title, value: media.figure.value });
      content = <Figure figure={media.figure} label={t("figureLabel")} sizes={sizes} />;
      break;
    case "slider":
      label = t("sliderAlt", { title });
      content = <Slider slider={media.slider} title={title} />;
      break;
    case "stills":
      label = t("stillsAlt", { title });
      content = (
        <>
          <PhoneFrame still={media.stills[0]} landscape sizes="420px" />
          <span className={styles.badge}>{t("gameArt")}</span>
        </>
      );
      break;
    case "flow":
      label = t("flowAlt", { title, source: media.flow.source, target: media.flow.target });
      content = (
        <>
          <Flow flow={media.flow} animate={animate} />
          <span className={styles.badge}>{t("illustration")}</span>
        </>
      );
      break;
  }

  // The slider is interactive, so it is not hidden behind a single image label.
  const interactive = media.kind === "slider";
  return (
    <div
      ref={ref}
      className={`${styles.root} ${variant === "card" ? styles.isCard : styles.isPage}`}
      data-kind={media.kind}
      {...(interactive ? { role: "group", "aria-label": label } : { role: "img", "aria-label": label })}
    >
      {content}
    </div>
  );
}

/** True while the pointer is on the card (the <article>) around `ref`. */
function useCardHover(ref: React.RefObject<HTMLElement | null>, enabled: boolean): boolean {
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    const card = ref.current?.closest("article");
    if (!enabled || !card) return;
    const enter = () => setHovered(true);
    const leave = () => setHovered(false);
    card.addEventListener("pointerenter", enter);
    card.addEventListener("pointerleave", leave);
    return () => {
      card.removeEventListener("pointerenter", enter);
      card.removeEventListener("pointerleave", leave);
    };
  }, [ref, enabled]);
  return enabled && hovered;
}

/** Three window dots for the title bars (drawn, so no icon font is needed). */
function Dots() {
  return (
    <span className={styles.dots} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

function BrowserFrame({ desktop, phone, clip, play, sizes }: { desktop: Still; phone?: Still; clip?: Clip; play: boolean; sizes: string }) {
  return (
    <div className={styles.stage}>
      <div className={styles.browser}>
        <div className={styles.bar}>
          <Dots />
          <span className={styles.address} aria-hidden="true" />
        </div>
        <div className={styles.screen}>
          <Image src={desktop.src} alt="" fill sizes={sizes} className={styles.cover} />
          {clip && <LoopClip clip={clip} play={play} />}
        </div>
      </div>
      {phone && (
        <div className={styles.phoneInset}>
          <Image src={phone.src} alt="" fill sizes="120px" className={styles.cover} />
        </div>
      )}
    </div>
  );
}

/** A muted loop that loads on its first play and pauses whenever `play` is false. */
function LoopClip({ clip, play }: { clip: Clip; play: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [showing, setShowing] = useState(false);
  if (play && !loaded) setLoaded(true); // adds the <source>s from now on
  useEffect(() => {
    const el = video.current;
    if (!el || !loaded) return;
    if (play) {
      el.play().catch(() => {}); // a blocked autoplay just keeps the still
    } else {
      el.pause();
    }
  }, [play, loaded]);
  return (
    <video
      ref={video}
      className={`${styles.clip} ${showing && play ? styles.clipOn : ""}`}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      tabIndex={-1}
      onPlaying={() => setShowing(true)}
    >
      {loaded && <source src={clip.webm} type="video/webm" />}
      {loaded && <source src={clip.mp4} type="video/mp4" />}
    </video>
  );
}

function Windows({ windows, animate, pair }: { windows: (Still & { title: string })[]; animate: boolean; pair: boolean }) {
  return (
    <div className={`${styles.stage} ${styles.windows}`} data-count={windows.length}>
      {windows.map((w) => (
        <figure key={w.src} className={styles.window} style={{ aspectRatio: `${w.width} / ${w.height + 28}` }}>
          <figcaption className={styles.bar}>
            <Dots />
            <span className={styles.windowTitle}>{w.title}</span>
          </figcaption>
          <div className={styles.screen}>
            <Image src={w.src} alt="" fill sizes="300px" className={styles.contain} />
          </div>
        </figure>
      ))}
      {/* Two chat clients: a dot carries a message from one to the other. */}
      {pair && <span className={`${styles.messageDot} ${animate ? styles.running : ""}`} aria-hidden="true" />}
    </div>
  );
}

function Terminal({ terminal, animate }: { terminal: { src: string; still: string; width: number; height: number }; animate: boolean }) {
  // The animated SVG restarts from the beginning each time it comes on screen;
  // otherwise the final screen (a separate still SVG) shows.
  return (
    <div className={styles.stage}>
      <div className={styles.terminal}>
        <div className={styles.bar}>
          <Dots />
        </div>
        <div className={styles.terminalScreen}>
          <Image
            key={animate ? "live" : "still"}
            src={animate ? terminal.src : terminal.still}
            alt=""
            width={terminal.width}
            height={terminal.height}
            unoptimized
            className={styles.terminalImage}
          />
        </div>
      </div>
    </div>
  );
}

function PhoneFrame({ still, landscape = false, sizes }: { still: Still; landscape?: boolean; sizes: string }) {
  return (
    <div className={styles.stage}>
      <div className={`${styles.phone} ${landscape ? styles.landscape : ""}`} style={{ aspectRatio: `${still.width} / ${still.height}` }}>
        <Image src={still.src} alt="" fill sizes={sizes} className={styles.cover} />
      </div>
    </div>
  );
}

function Pages({ pages, sizes }: { pages: Still[]; sizes: string }) {
  // The first page on top; the others peek out behind it.
  return (
    <div className={`${styles.stage} ${styles.pages}`}>
      {pages
        .slice(0, 3)
        .map((page, i) => (
          <div key={page.src} className={styles.page} data-depth={i}>
            <Image src={page.src} alt="" fill sizes={sizes} className={styles.cover} />
          </div>
        ))
        .reverse()}
    </div>
  );
}

function Figure({ figure, label, sizes }: { figure: Still & { value: string; detail?: string }; label: string; sizes: string }) {
  return (
    <div className={`${styles.stage} ${styles.figure}`}>
      <div className={styles.figureImage}>
        <Image src={figure.src} alt="" fill sizes={sizes} className={styles.contain} />
      </div>
      <p className={styles.figureNumber}>
        <span className={styles.figureLabel}>{label}</span>
        <strong dir="ltr">{figure.value}</strong>
        {figure.detail && <span dir="ltr">{figure.detail}</span>}
      </p>
    </div>
  );
}

function Slider({ slider, title }: { slider: { before: Still; after: Still }; title: string }) {
  const t = useTranslations("projects.media");
  const [position, setPosition] = useState(50);
  return (
    <div className={`${styles.stage} ${styles.slider}`} style={{ "--pos": `${position}%` } as React.CSSProperties}>
      <div className={styles.sliderFrame}>
        <Image src={slider.before.src} alt="" fill sizes="320px" className={styles.cover} />
        <div className={styles.sliderAfter}>
          <Image src={slider.after.src} alt="" fill sizes="320px" className={styles.cover} />
        </div>
        <span className={styles.sliderLine} aria-hidden="true" />
        <span className={`${styles.sliderTag} ${styles.tagBefore}`}>{t("before")}</span>
        <span className={`${styles.sliderTag} ${styles.tagAfter}`}>{t("after")}</span>
        {/* A native range input: keyboard, touch and screen readers work as usual. */}
        <input
          type="range"
          min={0}
          max={100}
          value={position}
          onChange={(event) => setPosition(Number(event.target.value))}
          className={styles.sliderInput}
          aria-label={t("sliderLabel", { title })}
          aria-valuetext={t("sliderValue", { percent: 100 - position })}
          dir="ltr"
        />
      </div>
    </div>
  );
}

function Flow({ flow, animate }: { flow: { source: string; script: string; target: string; columns: string[] }; animate: boolean }) {
  return (
    <div className={`${styles.stage} ${styles.flow} ${animate ? styles.running : ""}`} dir="ltr">
      <span className={styles.flowBox}>{flow.source}</span>
      <span className={styles.flowArrow} aria-hidden="true" />
      <span className={`${styles.flowBox} ${styles.flowScript}`}>{flow.script}</span>
      <span className={styles.flowArrow} aria-hidden="true" />
      <div className={styles.sheet}>
        <span className={styles.sheetName}>{flow.target}</span>
        <div className={styles.sheetGrid} style={{ gridTemplateColumns: `repeat(${flow.columns.length}, minmax(0, 1fr))` }}>
          {flow.columns.map((column) => (
            <span key={column} className={styles.sheetHead}>
              {column}
            </span>
          ))}
          {/* Grey bars only: the illustration shows rows arriving, not real data. */}
          {Array.from({ length: 4 * flow.columns.length }, (_, i) => (
            <span key={i} className={styles.sheetCell} style={{ "--row": Math.floor(i / flow.columns.length) } as React.CSSProperties} />
          ))}
        </div>
      </div>
    </div>
  );
}
