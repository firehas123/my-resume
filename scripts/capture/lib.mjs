// Helpers for `npm run capture` (scripts/capture.mjs): fetch a repo, serve it,
// drive it with Playwright, and turn the recordings into small web files.
//
// Everything here runs on a developer machine only (never on Vercel). It needs
// git, ffmpeg and, for some recipes, Docker. Old project code runs either in
// the Playwright browser sandbox or in a throwaway Docker container.

import { execFileSync, spawn } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import sharp from "sharp";

export const ROOT = process.cwd();
export const CACHE = join(ROOT, ".capture");
export const GITHUB_USER = "firehas123";

/** Largest allowed clip file (the media budget in CLAUDE.md is ~600 KB). */
export const CLIP_LIMIT = 600 * 1024;

export function run(cmd, args, options = {}) {
  return execFileSync(cmd, args, { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", maxBuffer: 1 << 28, ...options });
}

/** Clones (or updates) a public repo into .capture/repos/<name> and returns its folder. */
export function repoDir(name) {
  const dir = join(CACHE, "repos", name);
  if (existsSync(join(dir, ".git"))) {
    run("git", ["-C", dir, "pull", "-q", "--ff-only"]);
  } else {
    mkdirSync(join(CACHE, "repos"), { recursive: true });
    run("git", ["clone", "-q", "--depth", "1", `https://github.com/${GITHUB_USER}/${name}`, dir]);
  }
  return dir;
}

/** The output folder public/projects/<repo>/ (emptied first). */
export function outDir(name) {
  const dir = join(ROOT, "public", "projects", name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** A scratch folder for one capture run. */
export function scratch(name) {
  const dir = join(tmpdir(), `capture-${name}-${process.pid}`);
  mkdirSync(dir, { recursive: true });
  return dir;
}

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

/** A tiny static file server on a random local port. Returns { url, close }. */
export function serveStatic(dir, { fallback } = {}) {
  const server = http.createServer((req, res) => {
    let file = join(dir, decodeURIComponent(req.url.split("?")[0]));
    if (!file.startsWith(dir)) file = dir; // no ../ escapes
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!existsSync(file) && fallback) file = join(dir, fallback); // single-page apps
    if (!existsSync(file)) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { "content-type": TYPES[extname(file).toLowerCase()] ?? "application/octet-stream" });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      resolve({ url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() });
    });
  });
}

/** Waits until a URL answers (any HTTP status), for servers started in Docker. */
export async function waitForUrl(url, timeoutMs = 180_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    try {
      await fetch(url);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  throw new Error(`${url} did not start within ${timeoutMs / 1000}s`);
}

/** Starts a detached Docker container and returns a function that removes it (its `.id` is the container id). */
export function dockerRun(args) {
  const id = run("docker", ["run", "-d", "--rm", ...args]).trim();
  const stop = () => {
    try {
      run("docker", ["rm", "-f", id]);
    } catch {
      /* already gone */
    }
  };
  stop.id = id;
  return stop;
}

/** Builds one of the small helper images in scripts/capture/docker/. */
export function dockerImage(tag, dockerfile, buildArgs = []) {
  const folder = join(ROOT, "scripts", "capture", "docker");
  console.log(`  building image ${tag} ...`);
  const args = buildArgs.flatMap((a) => ["--build-arg", a]);
  run("docker", ["build", "-q", "-t", tag, ...args, "-f", join(folder, dockerfile), folder], { stdio: ["ignore", "pipe", "inherit"] });
  return tag;
}

/** Saves an image (file path or Buffer) as WebP, optionally resized to `width`. */
export async function toWebp(input, file, { width, quality = 74 } = {}) {
  let img = sharp(input);
  if (width) img = img.resize({ width, withoutEnlargement: true });
  const info = await img.webp({ quality, effort: 6 }).toFile(file);
  return { width: info.width, height: info.height };
}

/**
 * Cuts [start, start + duration] out of a recording and writes a muted,
 * looping-friendly MP4 (H.264) and WebM (VP9) under the size budget.
 */
export function encodeClip(source, outBase, { start, duration, width = 960, fps = 24 }) {
  const common = ["-y", "-ss", String(start), "-t", String(duration), "-i", source, "-an", "-vf", `fps=${fps},scale=${width}:-2:flags=lanczos`];
  for (let crf = 30; crf <= 44; crf += 3) {
    run("ffmpeg", [...common, "-c:v", "libx264", "-preset", "slow", "-crf", String(crf), "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${outBase}.mp4`]);
    if (statSync(`${outBase}.mp4`).size <= CLIP_LIMIT) break;
  }
  for (let crf = 38; crf <= 54; crf += 4) {
    run("ffmpeg", [...common, "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", String(crf), "-row-mt", "1", `${outBase}.webm`]);
    if (statSync(`${outBase}.webm`).size <= CLIP_LIMIT) break;
  }
  return { mp4: statSync(`${outBase}.mp4`).size, webm: statSync(`${outBase}.webm`).size };
}

/** Reads and updates src/data/project-media.json (the manifest the site reads). */
const MANIFEST = join(ROOT, "src", "data", "project-media.json");
export function readManifest() {
  return existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : {};
}
export function writeManifestEntry(name, entry) {
  const all = readManifest();
  all._help =
    "Generated by `npm run capture` (scripts/capture.mjs). Do not edit by hand: change the recipe in scripts/capture/recipes.mjs and run `npm run capture -- <repo>`.";
  all[name] = { ...entry, capturedAt: new Date().toISOString().slice(0, 10) };
  const sorted = Object.fromEntries(Object.keys(all).sort((a, b) => (a === "_help" ? -1 : b === "_help" ? 1 : a.localeCompare(b))).map((k) => [k, all[k]]));
  writeFileSync(MANIFEST, JSON.stringify(sorted, null, 2) + "\n");
}

/** Runs a command, streaming its output, and resolves with its exit code. */
export function runLive(cmd, args, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: "inherit", ...options });
    child.on("close", resolve);
  });
}

/**
 * Installs and builds a front end inside a throwaway Node container (network
 * only for npm), so old dependencies never run on the host itself.
 * Returns the folder of the built files.
 */
export function buildInDocker(repo, { sub = ".", image = "node:20", out = "build", env = [] }) {
  const uid = `${process.getuid()}:${process.getgid()}`;
  const workdir = `/src/${sub}`;
  const envArgs = env.flatMap((e) => ["-e", e]);
  const built = join(repo, sub, out);
  // Reuse an earlier build of the same checkout (CAPTURE_REBUILD=1 forces a new one).
  if (existsSync(built) && !process.env.CAPTURE_REBUILD) return built;
  console.log(`  npm install + build in ${image} ...`);
  run(
    "docker",
    ["run", "--rm", "--user", uid, "-e", "HOME=/tmp", "-e", "CI=false", ...envArgs, "-v", `${repo}:/src`, "-w", workdir, image,
      "sh", "-c", "(npm ci --no-audit --no-fund --loglevel=error || npm install --no-audit --no-fund --loglevel=error --legacy-peer-deps) && npm run build"],
    { stdio: ["ignore", "ignore", "inherit"] },
  );
  return built;
}
