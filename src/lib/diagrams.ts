// Typed access to src/data/project-diagrams.json (one flow diagram per
// project). The checks are in scripts/diagrams.test.mjs.

import file from "@/data/project-diagrams.json";

export type DiagramBox = { id: string; label: string; role: string };
/** [from, to] or [from, to, "both" | "back"]. */
export type DiagramLink = [string, string] | [string, string, "both" | "back"];
export type Diagram = { columns: DiagramBox[][]; links: DiagramLink[] };

const diagrams = file.diagrams as unknown as Record<string, Diagram>;

/** The diagram for a repository, or null when it has none. */
export function diagramFor(repoName: string): Diagram | null {
  return diagrams[repoName] ?? null;
}
