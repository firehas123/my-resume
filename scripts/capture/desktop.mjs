// Runs a Java Swing app on a virtual screen (Xvfb) inside Docker and saves
// the real windows as images. Window frames are drawn by the site, because
// Xvfb has no window manager (so no title bars of its own).

import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { dockerImage, run, scratch, toWebp } from "./lib.mjs";

/**
 * script: bash run in the container (repo mounted read-only at /src; save
 *         window shots into /shots with `shot "<window title>" /shots/x.png`).
 * windows: [{ file: "x.png", title: "Window title shown in the frame" }]
 * docker:  extra `docker run` arguments (for example a shared network).
 * jdk:     Java version of the image (8 for code that still uses JAXB).
 */
export async function captureWindows(name, repo, out, { script, windows, docker = ["--network", "none"], jdk = 17 }) {
  const image = dockerImage(jdk === 17 ? "resume-capture-java" : `resume-capture-java${jdk}`, "java.Dockerfile", [`JDK=${jdk}`]);
  const shots = scratch(name);
  mkdirSync(shots, { recursive: true });
  const prelude = "set -e; Xvfb :99 -screen 0 1280x800x24 -nolisten tcp >/dev/null 2>&1 & sleep 2;";
  run("docker", ["run", "--rm", ...docker, "-v", `${repo}:/src:ro`, "-v", `${shots}:/shots`, image, "bash", "-c", prelude + script], {
    stdio: ["ignore", "inherit", "inherit"],
    timeout: 600_000,
  });
  const result = [];
  for (const w of windows) {
    const file = join(shots, w.file);
    if (!existsSync(file)) throw new Error(`window shot ${w.file} was not made`);
    const src = w.file.replace(/\.png$/, ".webp");
    // Lossless: Swing UIs are flat colours and small text.
    result.push({ src, title: w.title, ...(await toWebp(file, join(out, src), { quality: 90 })) });
  }
  return { windows: result };
}
