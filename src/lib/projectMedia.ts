// Types for src/data/project-media.json, the real captures made by
// `npm run capture` (scripts/capture.mjs). One entry per repo; "kind" says
// how the card shows it. File names in the JSON are relative to
// public/projects/<repo>/; withBase() turns them into site paths.

export type Still = { src: string; width: number; height: number };
export type Clip = { mp4: string; webm: string; seconds: number };

export type ProjectMedia =
  // Web app: desktop screenshot, optional phone screenshot, short muted clip.
  | { kind: "browser" | "game"; desktop: Still; phone?: Still; clip?: Clip }
  // Desktop app: one or more real windows (the frame is drawn by the site).
  | { kind: "window"; windows: (Still & { title: string })[] }
  // Console: an SVG terminal that types itself out, plus its final screen.
  | { kind: "terminal"; terminal: { src: string; still: string; width: number; height: number; seconds: number } }
  // Android: a render of the real layout XML (not an emulator screenshot).
  | { kind: "layout"; layout: Still }
  // Guide: screenshots of the real pages.
  | { kind: "pages"; pages: Still[] }
  // Data: the real result figure plus its key number.
  | { kind: "figure"; figure: Still & { value: string; detail?: string } }
  // Image processing: before/after pair.
  | { kind: "slider"; slider: { before: Still; after: Still } }
  // Game without a build: real art from the repo.
  | { kind: "stills"; stills: Still[] }
  // Automation: names from the code, drawn as a labelled illustration.
  | { kind: "flow"; flow: { source: string; script: string; target: string; columns: string[] } };

export type MediaKind = ProjectMedia["kind"];

/** Prefixes every file name (keys "src", "still", "mp4", "webm") with `base`. */
export function withBase<T>(value: T, base: string): T {
  if (Array.isArray(value)) return value.map((v) => withBase(v, base)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, v]) => [
        key,
        typeof v === "string" && ["src", "still", "mp4", "webm"].includes(key) ? base + v : withBase(v, base),
      ]),
    ) as T;
  }
  return value;
}

/** The main still picture of a media entry (for link previews and print), or null. */
export function mainStill(media: ProjectMedia): Still | null {
  switch (media.kind) {
    case "browser":
    case "game":
      return media.desktop;
    case "window":
      return media.windows[0];
    case "layout":
      return media.layout;
    case "pages":
      return media.pages[0];
    case "figure":
      return media.figure;
    case "slider":
      return media.slider.after;
    case "stills":
      return media.stills[0];
    default:
      return null;
  }
}
