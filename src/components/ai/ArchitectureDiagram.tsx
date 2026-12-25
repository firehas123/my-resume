"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeftIcon, ArrowRightIcon } from "@/components/ui/icons";
import styles from "./ArchitectureDiagram.module.css";

// How my AI-built projects are made, as one tall diagram that fits a phone:
// phone -> task inbox -> headless computer (watcher, coding agent) -> live apps,
// plus the headless computer's own services and the GPU PC for local AI.
//
// - Every box is a button: tap (or Enter/Space) shows its explanation in the
//   panel. The panel's arrows step through all 12 parts in order.
// - Small dots flow along the arrows (CSS only: a dotted stroke whose offset
//   moves). The lines of the selected step are highlighted. The flow pauses
//   while the diagram is off screen and is switched off with "reduce motion".
//
// - `compact` (home page): the same drawing and flowing dots, smaller, without
//   the panel and not clickable; a link next to it opens the full view.
//
// The texts live in messages -> aiProjects.nodes. On purpose there are no
// host names, addresses or ports anywhere.

/** The boxes: position and size in SVG units (viewBox 360 x 656). */
const NODES = {
  phone: { x: 110, y: 8, w: 140, h: 48 },
  inbox: { x: 12, y: 100, w: 156, h: 56 },
  apps: { x: 192, y: 100, w: 156, h: 56, sub: "Vercel · Supabase" },
  watcher: { x: 32, y: 258, w: 136, h: 56 },
  claude: { x: 192, y: 258, w: 136, h: 56, sub: "Claude Code" },
  hub: { x: 32, y: 340, w: 90, h: 50 },
  monitoring: { x: 132, y: 340, w: 96, h: 50 },
  collectors: { x: 238, y: 340, w: 90, h: 50 },
  gateway: { x: 32, y: 414, w: 296, h: 50 },
  pc: { x: 84, y: 552, w: 192, h: 56, sub: "GPU · Wake-on-LAN" },
} as const;

type NodeId = keyof typeof NODES | "server" | "tailnet";
/** The order of the 12 steps (the panel's arrows follow it). */
const ORDER: NodeId[] = ["phone", "inbox", "watcher", "claude", "apps", "server", "hub", "monitoring", "collectors", "gateway", "pc", "tailnet"];

/** The lines, each joining two boxes; `label` is a key in aiProjects.edges.
 *  Each path is drawn in the direction the work flows (the dots follow it). */
const EDGES: { d: string; from: NodeId; to: NodeId; label?: string; lx?: number; ly?: number; dashed?: boolean }[] = [
  { d: "M150 56 C150 78 90 76 90 98", from: "phone", to: "inbox", label: "task", lx: 128, ly: 86 },
  { d: "M90 156 L90 256", from: "inbox", to: "watcher", label: "pickUp", lx: 98, ly: 175 },
  { d: "M168 286 L190 286", from: "watcher", to: "claude" },
  { d: "M230 256 L230 158", from: "claude", to: "apps", label: "deploy", lx: 238, ly: 240 },
  { d: "M335 158 L335 439 L330 439", from: "apps", to: "gateway", label: "aiJobs", lx: 328, ly: 176, dashed: true },
  { d: "M180 464 L180 550", from: "gateway", to: "pc", label: "wakes", lx: 188, ly: 512, dashed: true },
];

const key = (from: NodeId, to: NodeId) => `${from}-${to}`;

/** Which lines light up for each step: the ones going in and out of a box;
 *  for the two regions, the lines that run inside them. */
const ACTIVE_EDGES: Partial<Record<NodeId, string[]>> = {
  server: ["watcher-claude"],
  tailnet: ["inbox-watcher", "gateway-pc"],
};
function activeEdges(step: NodeId): string[] {
  return ACTIVE_EDGES[step] ?? EDGES.filter((e) => e.from === step || e.to === step).map((e) => key(e.from, e.to));
}

/** Where each line ends, for its arrow tip (direction in degrees: 0 = right, 90 = down). */
const TIPS: Record<string, [number, number, number]> = {
  "phone-inbox": [90, 98, 90],
  "inbox-watcher": [90, 256, 90],
  "watcher-claude": [190, 286, 0],
  "claude-apps": [230, 158, -90],
  "apps-gateway": [330, 439, 180],
  "gateway-pc": [180, 550, 90],
};

function Tip({ at }: { at: [number, number, number] }) {
  const [x, y, angle] = at;
  return <path d="M-6 -5 L0 0 L-6 5" transform={`translate(${x} ${y}) rotate(${angle})`} fill="none" />;
}

// Long translated labels (e.g. "Monitorización") shrink to fit their box; 14px at most.
function labelSize(text: string, boxWidth: number) {
  return Math.min(14, (boxWidth - 14) / (text.length * 0.58));
}

export function ArchitectureDiagram({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("aiProjects");
  const [selected, setSelected] = useState<NodeId>("phone");
  const svgRef = useRef<SVGSVGElement>(null);
  // The dots only move while the diagram is on screen.
  const [onScreen, setOnScreen] = useState(false);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  // Keyboard: Enter or Space acts like a tap (the boxes are SVG, not <button>).
  // In the compact view the boxes are only a picture (not focusable).
  const press = (id: NodeId) =>
    compact
      ? {}
      : {
          role: "button",
          tabIndex: 0,
          "aria-pressed": selected === id,
          onClick: () => setSelected(id),
          onKeyDown: (event: React.KeyboardEvent) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setSelected(id);
            }
          },
        };

  const index = ORDER.indexOf(selected);
  // Step forward or back through the 12 parts, wrapping at both ends.
  const go = (delta: number) => setSelected(ORDER[(index + delta + ORDER.length) % ORDER.length]);
  const active = (id: NodeId) => (!compact && selected === id ? styles.active : "");
  // Compact: no step is selected, every line flows the same.
  const lit = compact ? [] : activeEdges(selected);

  return (
    <div className={`${styles.layout} ${compact ? styles.compact : ""}`}>
      {/* The explanation of the selected box; read out when it changes. */}
      {!compact && (
        <div className={styles.panel}>
          <div className={styles.panelBar}>
            <p className={styles.panelKicker}>
              {index + 1} / {ORDER.length}
            </p>
            <div className={styles.stepButtons}>
              <button type="button" className={styles.stepButton} onClick={() => go(-1)} aria-label={t("prevStep")}>
                <ArrowLeftIcon size={18} />
              </button>
              <button type="button" className={styles.stepButton} onClick={() => go(1)} aria-label={t("nextStep")}>
                <ArrowRightIcon size={18} />
              </button>
            </div>
          </div>
          <div aria-live="polite">
            <h3 className={styles.panelTitle}>{t(`nodes.${selected}.title`)}</h3>
            <p className={styles.panelText}>{t(`nodes.${selected}.text`)}</p>
          </div>
        </div>
      )}

      {/* direction="ltr": the drawing has a fixed layout; Arabic labels still read right to left. */}
      <svg
        ref={svgRef}
        viewBox="0 0 360 656"
        className={`${styles.svg} ${onScreen ? "" : styles.paused}`}
        role={compact ? "img" : "group"}
        aria-label={compact ? t("archTitle") : t("diagramLabel")}
        direction="ltr"
      >
        {/* Background of the headless computer box, under the lines. */}
        <rect x={18} y={220} width={324} height={260} rx={18} className={styles.serverFill} aria-hidden="true" />

        {EDGES.map((edge) => {
          const id = key(edge.from, edge.to);
          return (
            <g key={id} className={`${styles.edge} ${edge.dashed ? styles.dashed : ""} ${lit.includes(id) ? styles.edgeActive : ""}`} aria-hidden="true">
              <path d={edge.d} fill="none" className={styles.line} />
              {/* The flowing dots: the same path, drawn as a moving dotted stroke. */}
              <path d={edge.d} fill="none" className={styles.flow} />
              <Tip at={TIPS[id]} />
              {edge.label && (
                <text x={edge.lx} y={edge.ly} className={styles.edgeLabel} textAnchor={edge.from === "apps" ? "end" : "start"}>
                  {t(`edges.${edge.label}`)}
                </text>
              )}
            </g>
          );
        })}

        {/* The private network (dashed) and the headless computer inside it: also buttons. */}
        <g className={`${styles.region} ${styles.tailnet} ${active("tailnet")}`} {...press("tailnet")} aria-label={compact ? undefined : t("nodes.tailnet.title")}>
          <rect x={4} y={184} width={352} height={464} rx={22} />
          <text x={20} y={206} className={styles.regionLabel}>
            {t("nodes.tailnet.label")}
          </text>
        </g>
        <g className={`${styles.region} ${styles.server} ${active("server")}`} {...press("server")} aria-label={compact ? undefined : t("nodes.server.title")}>
          <rect x={18} y={220} width={324} height={260} rx={18} />
          <text x={32} y={244} className={styles.regionLabel}>
            {t("nodes.server.label")}
          </text>
        </g>

        {(Object.keys(NODES) as (keyof typeof NODES)[]).map((id) => {
          const n = NODES[id];
          const sub = "sub" in n ? n.sub : undefined;
          const cx = n.x + n.w / 2;
          return (
            // No aria-label: the box is named by its own visible text (label and tool line).
            <g key={id} className={`${styles.node} ${active(id)}`} {...press(id)}>
              <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={12} />
              <text x={cx} y={n.y + n.h / 2 + (sub ? -6 : 1)} className={styles.label} style={{ fontSize: labelSize(t(`nodes.${id}.label`), n.w) }} textAnchor="middle" dominantBaseline="middle">
                {t(`nodes.${id}.label`)}
              </text>
              {/* A small second line: the tool behind the box. */}
              {sub && (
                <text x={cx} y={n.y + n.h / 2 + 13} className={styles.sub} textAnchor="middle" dominantBaseline="middle">
                  {sub}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
