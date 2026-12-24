import { useTranslations } from "next-intl";
import type { Diagram, DiagramBox } from "@/lib/diagrams";
import { flowText, layoutDiagram } from "../../../scripts/lib/diagrams.mjs";
import styles from "./ProjectDiagram.module.css";

// One project's flow diagram as SVG, in the site's single-stroke style. Two
// drawings are rendered: columns side by side (wide) and stacked (narrow);
// a container query in the CSS shows the one that fits the space it is in.
// Works in server and client components (no async, no state).
//
// variant "full" (project page): every box shows its name and a role word.
// variant "card" (project cards): names only, bigger, so it stays readable small.

/** What layoutDiagram() returns (it is plain JavaScript, so the type is written here). */
type Layout = {
  width: number;
  height: number;
  boxes: (DiagramBox & { x: number; y: number; w: number; h: number })[];
  lines: { d: string; startArrow: boolean; endArrow: boolean; start: number[]; end: number[] }[];
};

const SIZES = {
  full: {
    row: { box: [164, 62], gap: [48, 20], pad: 12 },
    column: { box: [164, 62], gap: [40, 16], pad: 12 },
  },
  card: {
    row: { box: [168, 52], gap: [40, 18], pad: 14 },
    column: { box: [168, 48], gap: [28, 14], pad: 14 },
  },
} as const;

/** The arrow tip at `point`, pointing away from `from` (a small open chevron). */
function arrowHead(point: number[], direction: "right" | "left" | "down" | "up") {
  const [x, y] = point;
  const s = 6;
  switch (direction) {
    case "right":
      return `M${x - s} ${y - s} L${x} ${y} L${x - s} ${y + s}`;
    case "left":
      return `M${x + s} ${y - s} L${x} ${y} L${x + s} ${y + s}`;
    case "down":
      return `M${x - s} ${y - s} L${x} ${y} L${x + s} ${y - s}`;
    default:
      return `M${x - s} ${y + s} L${x} ${y} L${x + s} ${y + s}`;
  }
}

/** Shrinks the font for long names so they stay inside the box (an estimate: 0.56em per character). */
function fitFont(text: string, max: number, boxWidth: number) {
  return Math.min(max, (boxWidth - 18) / (text.length * 0.56));
}

function Drawing({ layout, row, variant, roleOf }: { layout: Layout; row: boolean; variant: "full" | "card"; roleOf: (role: string) => string }) {
  const labelMax = variant === "card" ? 18 : 15;
  return (
    <svg viewBox={`0 0 ${layout.width} ${layout.height}`} className={`${styles.svg} ${row ? styles.row : styles.column}`} aria-hidden="true" focusable="false" direction="ltr">
      {layout.lines.map((line, i) => (
        <g key={i} className={styles.line}>
          <path d={line.d} fill="none" />
          {line.endArrow && <path d={arrowHead(line.end, row ? "right" : "down")} fill="none" />}
          {line.startArrow && <path d={arrowHead(line.start, row ? "left" : "up")} fill="none" />}
        </g>
      ))}
      {layout.boxes.map((box) => {
        const cx = box.x + box.w / 2;
        const showRole = variant === "full";
        return (
          <g key={box.id}>
            <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={12} className={styles.box} />
            <text x={cx} y={box.y + (showRole ? box.h / 2 - 3 : box.h / 2 + 1)} className={styles.label} fontSize={fitFont(box.label, labelMax, box.w)} textAnchor="middle" dominantBaseline="middle">
              {box.label}
            </text>
            {showRole && (
              <text x={cx} y={box.y + box.h / 2 + 16} className={styles.role} textAnchor="middle" dominantBaseline="middle">
                {roleOf(box.role)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function ProjectDiagram({ diagram, name, variant = "full" }: { diagram: Diagram; name: string; variant?: "full" | "card" }) {
  const t = useTranslations("diagram");
  const roleOf = (role: string) => t(`roles.${role}` as never);
  const sizes = SIZES[variant];
  const describe = (box: DiagramBox) => `${box.label} (${roleOf(box.role)})`;
  return (
    // Project page: role="img" + label, so screen readers hear the flow as one
    // sentence. On cards it is decoration (the card's text says what it is).
    <div
      className={`${styles.wrap} ${variant === "card" ? styles.card : styles.full}`}
      {...(variant === "card" ? { "aria-hidden": true } : { role: "img", "aria-label": t("flow", { name, flow: flowText(diagram, describe) }) })}
    >
      <Drawing layout={layoutDiagram(diagram, "row", sizes.row) as Layout} row variant={variant} roleOf={roleOf} />
      <Drawing layout={layoutDiagram(diagram, "column", sizes.column) as Layout} row={false} variant={variant} roleOf={roleOf} />
    </div>
  );
}
