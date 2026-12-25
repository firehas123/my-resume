// Console programs: build and run them in a container without network,
// drive a short scripted session through a pseudo-terminal (pty-record.py),
// and turn the recording into an SVG terminal that types itself out.
//
// The SVG is plain text and CSS: each state of each screen line is a <text>
// element that is shown only during its moment of the session. Without
// animation (prefers-reduced-motion, or the still file) the final screen shows.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, dockerImage, run, scratch } from "./lib.mjs";

/**
 * setup: bash run first in /w (a copy of the repo), e.g. compiling.
 * cmd:   the program to record (run in /w).
 * steps: [[expect, text], ...] see pty-record.py.
 */
export async function captureTerminal(name, repo, out, { setup = "", cmd, steps, cols = 64, rows = 18 }) {
  const image = dockerImage("resume-capture-cpp", "cpp.Dockerfile");
  const tmp = scratch(name);
  writeFileSync(join(tmp, "steps.json"), JSON.stringify(steps));
  const uid = `${process.getuid()}:${process.getgid()}`;
  const script = [
    "set -e",
    "cp -r /src /w && cd /w",
    setup,
    `python3 /rec/pty-record.py /shots/session.cast /shots/steps.json ${cols} ${rows} -- ${cmd}`,
    `chown -R ${uid} /shots`,
  ].join("\n");
  run("docker", ["run", "--rm", "--network", "none", "-v", `${repo}:/src:ro`, "-v", `${tmp}:/shots`,
    "-v", `${join(ROOT, "scripts", "capture")}:/rec:ro`, image, "bash", "-c", script], { stdio: ["ignore", "inherit", "inherit"], timeout: 300_000 });
  const cast = readFileSync(join(tmp, "session.cast"), "utf8");
  const animated = castToSvg(cast, { animated: true });
  writeFileSync(join(out, "terminal.svg"), animated.svg);
  writeFileSync(join(out, "terminal-still.svg"), castToSvg(cast, { animated: false }).svg);
  console.log(`  terminal ${animated.seconds}s, ${(animated.svg.length / 1024) | 0} KB`);
  return { terminal: { src: "terminal.svg", still: "terminal-still.svg", width: animated.width, height: animated.height, seconds: animated.seconds } };
}

const FONT = 13; // px
const CHAR = FONT * 0.6; // monospace advance
const LINE = 17;
const PAD = 12;
const MAX_GAP = 1.2; // longer pauses in the recording are shortened to this
const HOLD = 3; // seconds the final screen stays before the loop restarts

/** A tiny terminal model: enough for line-based programs and "clear screen". */
function replay(cast) {
  const [headerLine, ...eventLines] = cast.trim().split("\n");
  const { width: cols, height: rows } = JSON.parse(headerLine);
  const events = eventLines.map((l) => JSON.parse(l));

  // Shorten long pauses (busy-wait "loading" loops, start-up).
  let last = 0;
  let shift = 0;
  for (const e of events) {
    const gap = e[0] - last;
    last = e[0];
    if (gap > MAX_GAP) shift += gap - MAX_GAP;
    e[0] = Math.max(0, e[0] - shift);
  }

  const pages = [];
  let page;
  const newPage = (t) => {
    page = { start: t, lines: [], snaps: [], scroll: [[t, 0]] };
    pages.push(page);
  };
  newPage(0);
  let row = 0;
  let col = 0;
  const put = (ch) => {
    if (col >= cols) {
      row++;
      col = 0;
    }
    const line = (page.lines[row] ?? "").padEnd(col, " ");
    page.lines[row] = line.slice(0, col) + ch + line.slice(col + 1);
    col++;
  };

  for (const [t, , data] of events) {
    const before = page.lines.slice();
    const pageBefore = page;
    let i = 0;
    while (i < data.length) {
      const ch = data[i];
      if (ch === "\x1b") {
        const m = /^\x1b(\[[0-9;?]*[A-Za-z]|\][^\x07]*\x07|.)/.exec(data.slice(i));
        const seq = m ? m[0] : ch;
        if (/^\x1b\[[23]?J$/.test(seq) && page.lines.some((l) => l && l.trim())) {
          newPage(t);
          row = 0;
          col = 0;
        } else if (/^\x1b\[H$/.test(seq)) {
          row = 0;
          col = 0;
        }
        i += seq.length;
        continue;
      }
      if (ch === "\r") col = 0;
      else if (ch === "\n") {
        row++;
        col = 0;
      } else if (ch === "\b") col = Math.max(0, col - 1);
      else if (ch === "\t") do put(" "); while (col % 8 !== 0);
      else if (ch >= " ") put(ch);
      i++;
    }
    // Remember every line that changed at this moment.
    page.lines.forEach((text, r) => {
      if (page !== pageBefore || text !== before[r]) page.snaps.push({ t, row: r, text: (text ?? "").trimEnd() });
    });
    // Scroll so that the cursor row stays on screen.
    const top = Math.max(0, row - rows + 1, page.scroll.at(-1)[1]);
    if (top !== page.scroll.at(-1)[1]) page.scroll.push([t, top]);
  }
  const end = (events.at(-1)?.[0] ?? 0) + HOLD;
  return { cols, rows, pages, end };
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const pct = (t, end) => `${Math.round((t / end) * 100000) / 1000}%`;

export function castToSvg(cast, { animated }) {
  const { cols, rows, pages, end } = replay(cast);
  const width = Math.round(cols * CHAR + PAD * 2);
  const height = rows * LINE + PAD * 2 - 4;
  const css = [];
  const body = [];
  let n = 0;
  const lastPage = pages.length - 1;

  pages.forEach((page, p) => {
    if (!animated && p !== lastPage) return;
    const pageEnd = pages[p + 1]?.start ?? end;
    const finalTop = page.scroll.at(-1)[1];
    // Per row: the moments its text changed.
    const byRow = new Map();
    for (const s of page.snaps) (byRow.get(s.row) ?? byRow.set(s.row, []).get(s.row)).push(s);

    let pageAttrs = "";
    let scrollAttrs = `transform="translate(0 ${-finalTop * LINE})"`;
    if (animated) {
      const id = `p${p}`;
      // The page is visible from its start until the next "clear screen".
      css.push(`@keyframes ${id}{0%{opacity:0}${pct(page.start, end)}{opacity:1}${p === lastPage ? "" : `${pct(pageEnd, end)}{opacity:0}`}}`);
      pageAttrs = ` class="a${p === lastPage ? "" : " h"}" style="animation-name:${id}"`;
      if (page.scroll.length > 1) {
        const steps = page.scroll.map(([t, top]) => `${pct(t, end)}{transform:translateY(${-top * LINE}px)}`).join("");
        css.push(`@keyframes s${p}{0%{transform:translateY(0)}${steps}}`);
        scrollAttrs = `class="a" style="animation-name:s${p};transform:translateY(${-finalTop * LINE}px)"`;
      }
    }
    const lines = [];
    for (const [r, snaps] of byRow) {
      const y = FONT + 1 + r * LINE; // inside the clipped text area
      snaps.forEach((s, i) => {
        const until = snaps[i + 1]?.t ?? end;
        const isFinal = i === snaps.length - 1;
        if (!s.text) return;
        if (!animated) {
          if (isFinal) lines.push(`<text x="${PAD}" y="${y}">${esc(s.text)}</text>`);
          return;
        }
        const id = `k${n++}`;
        css.push(`@keyframes ${id}{0%{opacity:0}${pct(s.t, end)}{opacity:1}${isFinal ? "" : `${pct(until, end)}{opacity:0}`}}`);
        lines.push(`<text x="${PAD}" y="${y}" class="a${isFinal ? "" : " h"}" style="animation-name:${id}">${esc(s.text)}</text>`);
      });
    }
    body.push(`<g${pageAttrs}><g ${scrollAttrs}>${lines.join("")}</g></g>`);
  });

  const style = [
    `text{font-family:ui-monospace,"Geist Mono",Menlo,Consolas,"DejaVu Sans Mono",monospace;font-size:${FONT}px;fill:#e4e4e7;white-space:pre}`,
    animated ? `.a{animation-duration:${end.toFixed(2)}s;animation-iteration-count:infinite;animation-timing-function:step-end}.h{opacity:0}` : "",
    ...css,
    animated ? "@media (prefers-reduced-motion:reduce){.a{animation:none!important}}" : "",
  ].join("");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">` +
    `<style>${style}</style><rect width="100%" height="100%" fill="#0d0d10"/>` +
    `<svg x="0" y="${PAD - 2}" width="${width}" height="${rows * LINE}" overflow="hidden">${body.join("")}</svg></svg>\n`;
  return { svg, width, height, seconds: Math.round(end * 10) / 10 };
}
