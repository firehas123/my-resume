// Flow diagrams for the projects (src/data/project-diagrams.json): the
// checks and the layout maths. Plain JavaScript so the website and the tests
// share it. The drawing itself is src/components/projects/ProjectDiagram.tsx.
//
// A diagram is a few columns that are read from left to right (or top to
// bottom on narrow screens). Each column holds one or two boxes; a link joins
// a box to a box in the next column.

export const MAX_COLUMNS = 4;
export const MAX_PER_COLUMN = 2;
export const MAX_LABEL = 18;

/** Problems in one diagram as strings (empty = fine). `roles` = the known role words. */
export function diagramProblems(name, diagram, roles) {
  const problems = [];
  const column = new Map(); // box id -> column index
  if (!Array.isArray(diagram?.columns) || diagram.columns.length < 2) return [`${name}: needs at least 2 columns`];
  if (diagram.columns.length > MAX_COLUMNS) problems.push(`${name}: more than ${MAX_COLUMNS} columns`);
  diagram.columns.forEach((boxes, c) => {
    if (boxes.length < 1 || boxes.length > MAX_PER_COLUMN) problems.push(`${name}: column ${c + 1} needs 1 or ${MAX_PER_COLUMN} boxes`);
    for (const box of boxes) {
      if (column.has(box.id)) problems.push(`${name}: box id "${box.id}" is used twice`);
      column.set(box.id, c);
      if (!box.label || box.label.length > MAX_LABEL) problems.push(`${name}: label "${box.label}" must be 1-${MAX_LABEL} characters`);
      if (!roles.includes(box.role)) problems.push(`${name}: role "${box.role}" is not in messages → diagram.roles`);
    }
  });
  for (const [from, to, kind] of diagram.links ?? []) {
    if (!column.has(from) || !column.has(to)) {
      problems.push(`${name}: link ${from} → ${to} names an unknown box`);
      continue;
    }
    if (column.get(to) !== column.get(from) + 1) problems.push(`${name}: link ${from} → ${to} must go to the next column`);
    if (kind !== undefined && kind !== "both" && kind !== "back") problems.push(`${name}: link kind "${kind}" must be "both" or "back"`);
  }
  return problems;
}

/**
 * Where every box and line goes, in SVG units.
 * orientation "row": columns side by side (wide screens);
 * "column": columns stacked, top to bottom (phones).
 * size: { box: [width, height], gap: [between columns, between boxes], pad }.
 * Returns { width, height, boxes: [{ ...box, x, y, w, h }], lines: [{ d, startArrow, endArrow, from, to }] }.
 */
export function layoutDiagram(diagram, orientation, size) {
  const [w, h] = size.box;
  const [gapMain, gapCross] = size.gap;
  const pad = size.pad;
  const n = diagram.columns.length;
  const most = Math.max(...diagram.columns.map((boxes) => boxes.length));
  const row = orientation === "row";
  // Length along the reading direction, and across it.
  const step = (row ? w : h) + gapMain;
  const crossOf = (k) => k * (row ? h : w) + (k - 1) * gapCross;
  const main = 2 * pad + n * (row ? w : h) + (n - 1) * gapMain;
  const cross = 2 * pad + crossOf(most);

  const placed = new Map();
  diagram.columns.forEach((boxes, c) => {
    const start = (cross - crossOf(boxes.length)) / 2; // centre short columns
    boxes.forEach((box, r) => {
      const along = pad + c * step;
      const across = start + r * ((row ? h : w) + gapCross);
      placed.set(box.id, { ...box, x: row ? along : across, y: row ? across : along, w, h });
    });
  });

  const lines = (diagram.links ?? []).map(([fromId, toId, kind]) => {
    const a = placed.get(fromId);
    const b = placed.get(toId);
    // From the side of `a` that faces `b` to the side of `b` that faces `a`.
    const [x1, y1] = row ? [a.x + w, a.y + h / 2] : [a.x + w / 2, a.y + h];
    const [x2, y2] = row ? [b.x, b.y + h / 2] : [b.x + w / 2, b.y];
    const mid = row ? (x1 + x2) / 2 : (y1 + y2) / 2;
    // A soft S-curve: leaves and arrives straight, bends in the gap.
    const d = row ? `M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}` : `M${x1} ${y1} C${x1} ${mid} ${x2} ${mid} ${x2} ${y2}`;
    return { d, from: fromId, to: toId, startArrow: kind === "both" || kind === "back", endArrow: kind !== "back", start: [x1, y1], end: [x2, y2] };
  });

  return { width: row ? main : cross, height: row ? cross : main, boxes: [...placed.values()], lines };
}

/** "index.html → quiz.js, coding.js → …": the diagram as one line of text for screen readers. */
export function flowText(diagram, describe) {
  return diagram.columns.map((boxes) => boxes.map(describe).join(", ")).join(" → ");
}
