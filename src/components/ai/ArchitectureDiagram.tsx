"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import styles from "./ArchitectureDiagram.module.css";

// How my AI-built projects are made, as one tall diagram that fits a phone:
// phone -> task inbox -> home server (watcher, Claude Code) -> live apps,
// plus the home server's own services and the GPU PC for local AI.
// Every box is a button: tap (or Enter/Space) shows its explanation in the
// panel. The texts live in messages -> aiProjects.nodes. On purpose there are
// no host names, addresses, ports or network names anywhere.

/** The boxes: position and size in SVG units (viewBox 360 x 656). */
const NODES = {
  phone: { x: 110, y: 8, w: 140, h: 48 },
  inbox: { x: 12, y: 100, w: 156, h: 56, sub: "GitHub" },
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
const ORDER: NodeId[] = ["phone", "inbox", "watcher", "claude", "apps", "server", "hub", "monitoring", "collectors", "gateway", "pc", "tailnet"];

/** The lines, each joining two boxes; `label` is a key in aiProjects.edges. */
const EDGES: { d: string; from: NodeId; to: NodeId; label?: string; lx?: number; ly?: number; dashed?: boolean }[] = [
  // phone -> inbox
  { d: "M150 56 C150 78 90 76 90 98", from: "phone", to: "inbox", label: "task", lx: 128, ly: 86 },
  // inbox -> watcher (down into the private network)
  { d: "M90 156 L90 256", from: "inbox", to: "watcher", label: "pickUp", lx: 98, ly: 175 },
  // watcher -> Claude Code
  { d: "M168 286 L190 286", from: "watcher", to: "claude" },
  // Claude Code -> live apps (push to main, Vercel deploys)
  { d: "M230 256 L230 158", from: "claude", to: "apps", label: "deploy", lx: 238, ly: 240 },
  // apps -> AI gateway, down the right side inside the home server box
  { d: "M335 158 L335 439 L330 439", from: "apps", to: "gateway", label: "aiJobs", lx: 328, ly: 176, dashed: true },
  // gateway -> PC (wakes it)
  { d: "M180 464 L180 550", from: "gateway", to: "pc", label: "wakes", lx: 188, ly: 512, dashed: true },
];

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

export function ArchitectureDiagram() {
  const t = useTranslations("aiProjects");
  const [selected, setSelected] = useState<NodeId>("claude");

  // Keyboard: Enter or Space acts like a tap (the boxes are SVG, not <button>).
  const press = (id: NodeId) => ({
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
  });

  const active = (id: NodeId) => (selected === id ? styles.active : "");
  const touches = (from: NodeId, to: NodeId) => selected === from || selected === to;

  return (
    <div className={styles.layout}>
      {/* The explanation of the selected box; read out when it changes. */}
      <div className={styles.panel} aria-live="polite">
        <p className={styles.panelKicker}>
          {ORDER.indexOf(selected) + 1} / {ORDER.length}
        </p>
        <h3 className={styles.panelTitle}>{t(`nodes.${selected}.title`)}</h3>
        <p className={styles.panelText}>{t(`nodes.${selected}.text`)}</p>
      </div>

      {/* direction="ltr": the drawing has a fixed layout; Arabic labels still read right to left. */}
      <svg viewBox="0 0 360 656" className={styles.svg} role="group" aria-label={t("diagramLabel")} direction="ltr">
        {/* Background of the home server box, under the lines. */}
        <rect x={18} y={220} width={324} height={260} rx={18} className={styles.serverFill} aria-hidden="true" />

        {EDGES.map((edge) => (
          <g key={`${edge.from}-${edge.to}`} className={`${styles.edge} ${edge.dashed ? styles.dashed : ""} ${touches(edge.from, edge.to) ? styles.edgeActive : ""}`} aria-hidden="true">
            <path d={edge.d} fill="none" />
            <Tip at={TIPS[`${edge.from}-${edge.to}`]} />
            {edge.label && (
              <text x={edge.lx} y={edge.ly} className={styles.edgeLabel} textAnchor={edge.from === "apps" ? "end" : "start"}>
                {t(`edges.${edge.label}`)}
              </text>
            )}
          </g>
        ))}

        {/* The private network (dashed) and the home server inside it: also buttons. */}
        <g className={`${styles.region} ${styles.tailnet} ${active("tailnet")}`} {...press("tailnet")} aria-label={t("nodes.tailnet.title")}>
          <rect x={4} y={184} width={352} height={464} rx={22} />
          <text x={20} y={206} className={styles.regionLabel}>
            {t("nodes.tailnet.label")}
          </text>
        </g>
        <g className={`${styles.region} ${styles.server} ${active("server")}`} {...press("server")} aria-label={t("nodes.server.title")}>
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
            <g key={id} className={`${styles.node} ${active(id)}`} {...press(id)} aria-label={t(`nodes.${id}.title`)}>
              <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={12} />
              <text x={cx} y={n.y + n.h / 2 + (sub ? -6 : 1)} className={styles.label} style={{ fontSize: labelSize(t(`nodes.${id}.label`), n.w) }} textAnchor="middle" dominantBaseline="middle">
                {t(`nodes.${id}.label`)}
              </text>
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
