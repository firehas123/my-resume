#!/usr/bin/env node
// npm run capture [-- <repo> ...]
//
// Runs each project from its GitHub repo and records its real UI into
// public/projects/<repo>/, then writes src/data/project-media.json, which the
// project cards read. Without arguments every recipe runs; with repo names only
// those. The recipes are in scripts/capture/recipes.mjs.
//
// Needs (on a developer machine, never on Vercel): git, ffmpeg, Docker for the
// Java, C/C++ and server recipes, and the Playwright Chromium browser
// (npx playwright install chromium).

import { join } from "node:path";
import { capturePages, captureBrowser } from "./capture/browser.mjs";
import { outDir, repoDir, serveStatic, writeManifestEntry } from "./capture/lib.mjs";
import { RECIPES } from "./capture/recipes.mjs";

const wanted = process.argv.slice(2);
const names = wanted.length > 0 ? wanted : Object.keys(RECIPES);
let failed = 0;

for (const name of names) {
  const recipe = RECIPES[name];
  if (!recipe) {
    console.error(`No recipe for "${name}". Known: ${Object.keys(RECIPES).join(", ")}`);
    failed++;
    continue;
  }
  console.log(`\n${name} (${recipe.kind})`);
  try {
    const entry = await captureOne(name, recipe);
    writeManifestEntry(name, { kind: recipe.kind, ...entry });
    console.log("  done");
  } catch (error) {
    failed++;
    console.error(`  FAILED: ${error.message}`);
  }
}
process.exit(failed > 0 ? 1 : 0);

async function captureOne(name, recipe) {
  // Recipes that need no running code (figures, flows) still get a folder.
  const repo = recipe.noRepo ? null : repoDir(name);
  const out = outDir(name);
  let stop = () => {};
  let url = null;
  try {
    if (recipe.serve?.static !== undefined) {
      const server = await serveStatic(join(repo, recipe.serve.static), { fallback: recipe.serve.fallback });
      url = server.url;
      stop = server.close;
    } else if (recipe.start) {
      // A recipe that starts its own server (usually in Docker).
      const started = await recipe.start({ repo, name });
      url = started.url;
      stop = started.stop ?? started.close;
    }
    if (recipe.kind === "browser" || recipe.kind === "game") return await captureBrowser(name, recipe, out, { url });
    if (recipe.kind === "pages") return await capturePages(name, recipe, out, { url });
    // Every other kind brings its own capture function.
    return await recipe.capture({ repo, out, url, name });
  } finally {
    stop();
  }
}
