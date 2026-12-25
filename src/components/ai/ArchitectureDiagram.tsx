"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeftIcon, ArrowRightIcon } from "@/components/ui/icons";
import styles from "./ArchitectureDiagram.module.css";

// How my AI-built projects are made, as one tall diagram that fits a phone:
// twelve general steps from an idea to a live app and back (a loop), laid out
// as a snake of two columns.
//
// - Every box is a button: tap (or Enter/Space) shows its explanation in the
//   panel. The panel's arrows step through all 12 steps in order.
// - Small dots flow along the arrows (CSS only: a dotted stroke whose offset
//   moves). The lines of the selected step are highlighted. The flow pauses
//   while the diagram is off screen and is switched off with "reduce motion".
//
// The texts live in messages -> aiProjects.nodes. On purpose this is the
// general process only: no names of tools or services, no machines, networks,
// host names, addresses or ports.

/** The 12 steps in order (the panel's arrows and the flow follow it). */
const ORDER = ["idea", "spec", "plan", "agent", "tests", "review", "build", "deploy", "live", "monitoring", "feedback", "rules"] as const;
type NodeId = (typeof ORDER)[number];

// Box size and the snake layout (SVG units, viewBox 360 x 576): two steps per
// row, rows alternate left->right and right->left, joined on the outer side.
const W = 136;
const H = 52;
const LEFT = 32;
const RIGHT = 192;
const ROW = 98;
const TOP = 16;

/** Position of each box: row r, left or right column. */
const NODES = Object.fromEntries(
  ORDER.map((id, i) => {
    const row = Math.floor(i / 2);
    // Even rows run left -> right, odd rows right -> left.
    const first = i % 2 === 0;
    const onLeft = row % 2 === 0 ? first : !first;
    return [id, { x: onLeft ? LEFT : RIGHT, y: TOP + row * ROW, w: W, h: H }];
  }),
) as Record<NodeId, { x: number; y: number; w: number; h: number }>;

type Edge = { d: string; from: NodeId; to: NodeId; tip: [number, number, number]; dashed?: boolean };

/** The lines between neighbouring steps, drawn in the direction the work
 *  flows (the dots follow it), plus the dashed loop from the last step back
 *  to the first. `tip` is the arrow head: x, y and angle (0 = right, 90 = down). */
const EDGES: Edge[] = ORDER.slice(0, -1).map((from, i) => {
  const to = ORDER[i + 1];
  const a = NODES[from];
  const b = NODES[to];
  if (a.y === b.y) {
    // Same row: across, from one box's side to the other's.
    const y = a.y + H / 2;
    const rightwards = b.x > a.x;
    const x1 = rightwards ? a.x + W : a.x;
    const x2 = rightwards ? b.x - 2 : b.x + W + 2;
    return { d: `M${x1} ${y} L${x2} ${y}`, from, to, tip: [x2, y, rightwards ? 0 : 180] };
  }
  // Next row: straight down in the same column.
  const x = a.x + W / 2;
  return { d: `M${x} ${a.y + H} L${x} ${b.y - 2}`, from, to, tip: [x, b.y - 2, 90] };
});
{
  // The loop: from the last box's outer side, up the margin, into the first box.
  const last = NODES.rules;
  const first = NODES.idea;
  const y1 = last.y + H / 2;
  const y2 = first.y + H / 2;
  EDGES.push({ d: `M${last.x} ${y1} L14 ${y1} L14 ${y2} L${first.x - 2} ${y2}`, from: "rules", to: "idea", tip: [first.x - 2, y2, 0], dashed: true });
}

const key = (from: NodeId, to: NodeId) => `${from}-${to}`;

/** Which lines light up for a step: the ones going in and out of its box. */
function activeEdges(step: NodeId): string[] {
  return EDGES.filter((e) => e.from === step || e.to === step).map((e) => key(e.from, e.to));
}

function Tip({ at }: { at: [number, number, number] }) {
  const [x, y, angle] = at;
  return <path d="M-6 -5 L0 0 L-6 5" transform={`translate(${x} ${y}) rotate(${angle})`} fill="none" />;
}

// Long translated labels (e.g. "Agente di programmazione IA") shrink to fit their box; 14px at most.
function labelSize(text: string, boxWidth: number) {
  return Math.min(14, (boxWidth - 14) / (text.length * 0.58));
}

export function ArchitectureDiagram() {
  const t = useTranslations("aiProjects");
  const [selected, setSelected] = useState<NodeId>("idea");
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

  const index = ORDER.indexOf(selected);
  // Step forward or back through the 12 steps, wrapping at both ends.
  const go = (delta: number) => setSelected(ORDER[(index + delta + ORDER.length) % ORDER.length]);
  const active = (id: NodeId) => (selected === id ? styles.active : "");
  const lit = activeEdges(selected);

  return (
    <div className={styles.layout}>
      {/* The explanation of the selected box; read out when it changes. */}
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

      {/* direction="ltr": the drawing has a fixed layout; Arabic labels still read right to left. */}
      <svg
        ref={svgRef}
        viewBox="0 0 360 576"
        className={`${styles.svg} ${onScreen ? "" : styles.paused}`}
        role="group"
        aria-label={t("diagramLabel")}
        direction="ltr"
      >
        {EDGES.map((edge) => {
          const id = key(edge.from, edge.to);
          return (
            <g key={id} className={`${styles.edge} ${edge.dashed ? styles.dashed : ""} ${lit.includes(id) ? styles.edgeActive : ""}`} aria-hidden="true">
              <path d={edge.d} fill="none" className={styles.line} />
              {/* The flowing dots: the same path, drawn as a moving dotted stroke. */}
              <path d={edge.d} fill="none" className={styles.flow} />
              <Tip at={edge.tip} />
            </g>
          );
        })}

        {ORDER.map((id, i) => {
          const n = NODES[id];
          const label = t(`nodes.${id}.label`);
          return (
            <g key={id} className={`${styles.node} ${active(id)}`} {...press(id)} aria-label={`${i + 1} ${label}`}>
              <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={12} />
              {/* The step number, small, in the box's top corner. */}
              <text x={n.x + 10} y={n.y + 14} className={styles.sub} aria-hidden="true">
                {i + 1}
              </text>
              <text x={n.x + n.w / 2} y={n.y + n.h / 2 + 3} className={styles.label} style={{ fontSize: labelSize(label, n.w) }} textAnchor="middle" dominantBaseline="middle">
                {label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
