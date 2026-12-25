// Captures a web page with Playwright: a desktop still, a phone still and a
// short muted clip of the key interaction (recorded, then cut and encoded).

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { encodeClip, scratch, toWebp } from "./lib.mjs";

const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };

async function newContext(browser, viewport, recipe, extra = {}) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: extra.deviceScaleFactor ?? 1,
    isMobile: extra.isMobile ?? false,
    hasTouch: extra.isMobile ?? false,
    reducedMotion: "no-preference",
    colorScheme: recipe.colorScheme ?? "light",
    ...(extra.recordVideo ? { recordVideo: { dir: extra.recordVideo, size: viewport } } : {}),
  });
  // A fixed date when the page shows "days until ..." texts.
  if (recipe.clock) await context.clock.setFixedTime(new Date(recipe.clock));
  if (recipe.routes) await recipe.routes(context);
  // A seeded Math.random for pages that shuffle, so captures repeat exactly.
  if (recipe.seed !== undefined) {
    await context.addInitScript((seed) => {
      let s = seed >>> 0;
      Math.random = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    }, recipe.seed);
  }
  return context;
}

/**
 * recipe: { url, prepare(page, { phone }), play(page), phone?: false, clipSeconds? }
 * Writes desktop.webp, phone.webp, clip.mp4 and clip.webm into `out`.
 */
export async function captureBrowser(name, recipe, out, { url }) {
  const browser = await chromium.launch();
  const tmp = scratch(name);
  const files = {};
  try {
    // 1. Desktop: record the whole session, remember when the interaction runs.
    const context = await newContext(browser, DESKTOP, recipe, { recordVideo: tmp });
    const page = await context.newPage();
    const started = Date.now();
    page.on("pageerror", (e) => console.log(`  page error: ${e.message}`));
    await page.goto(url + (recipe.path ?? "/"), { waitUntil: "networkidle", timeout: 120_000 });
    if (recipe.prepare) await recipe.prepare(page, { phone: false });
    await page.waitForTimeout(400);
    const still = await page.screenshot();
    const from = (Date.now() - started) / 1000;
    if (recipe.play) await recipe.play(page);
    const to = (Date.now() - started) / 1000;
    await context.close(); // finishes the video file
    files.desktop = { src: "desktop.webp", ...(await toWebp(still, join(out, "desktop.webp"), { width: 1280 })) };

    if (recipe.play) {
      const video = join(tmp, readdirSync(tmp).find((f) => f.endsWith(".webm")));
      const duration = Math.min(recipe.clipSeconds ?? 6, to - from);
      const sizes = encodeClip(video, join(out, "clip"), { start: from + 0.05, duration, width: 960 });
      files.clip = { mp4: "clip.mp4", webm: "clip.webm", seconds: Math.round(duration * 10) / 10 };
      console.log(`  clip ${duration.toFixed(1)}s: mp4 ${(sizes.mp4 / 1024) | 0} KB, webm ${(sizes.webm / 1024) | 0} KB`);
    }

    // 2. Phone still (2x for sharp text in the small inset).
    if (recipe.phone !== false) {
      const phoneContext = await newContext(browser, PHONE, recipe, { deviceScaleFactor: 2, isMobile: true });
      const phonePage = await phoneContext.newPage();
      await phonePage.goto(url + (recipe.path ?? "/"), { waitUntil: "networkidle", timeout: 120_000 });
      if (recipe.prepare) await recipe.prepare(phonePage, { phone: true });
      await phonePage.waitForTimeout(400);
      const shot = await phonePage.screenshot();
      files.phone = { src: "phone.webp", ...(await toWebp(shot, join(out, "phone.webp"), { width: 360 })) };
      await phoneContext.close();
    }
  } finally {
    await browser.close();
  }
  return files;
}

/** Screenshots of several pages or states, for the "Guide" stack and similar. */
export async function capturePages(name, recipe, out, { url }) {
  const browser = await chromium.launch();
  const pages = [];
  try {
    const context = await newContext(browser, recipe.viewport ?? DESKTOP, recipe);
    const page = await context.newPage();
    await page.goto(url + (recipe.path ?? "/"), { waitUntil: "networkidle", timeout: 120_000 });
    for (const [i, step] of recipe.pages.entries()) {
      await step(page);
      await page.waitForTimeout(300);
      const shot = await page.screenshot();
      const src = `page-${i + 1}.webp`;
      pages.push({ src, ...(await toWebp(shot, join(out, src), { width: 960 })) });
    }
    await context.close();
  } finally {
    await browser.close();
  }
  return { pages };
}
