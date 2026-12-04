// Technology logos for the skills cloud, from the Devicon icon set
// (https://devicon.dev, MIT licence), installed through npm as "devicon".
// Which logo belongs to which skill is set in src/data/profile.json
// ("logos": ["java-plain"]); a skill without logos stays text only.
//
// scripts/copy-skill-icons.mjs copies the logos in use to public/skill-icons/
// before dev and build, so visitors get plain static files. This file runs on
// the server / at build time. Don't read from node_modules/devicon/icons here:
// the build would then copy all 102 MB of it into the server functions.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_LOCALE } from "@/i18n/config";
import { profileFor } from "@/lib/profile";

type DeviconEntry = { name: string; color: string };

const ICON_DIR = join(process.cwd(), "public", "skill-icons");
// Logo names look like "java-plain" or "amazonwebservices-plain-wordmark".
const NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Pill backgrounds in each theme (see --pill-bg in globals.css).
const PILL_BG = { dark: "#17171b", light: "#ffffff" } as const;
// WCAG 1.4.11: graphics need at least 3:1 contrast against their background.
const MIN_CONTRAST = 3;

let deviconColors: Map<string, string> | null = null;

// Official brand colours (Simple Icons, CC0), keyed by logo file name. A
// logo missing here falls back to Devicon's colour, then to the text colour.
// Gradle is lightened (brand #02303A is invisible on dark); unix stays neutral.
const BRAND: Record<string, string | null> = {
  "java-plain": "#ED8B00",
  "python-plain": "#3776AB",
  "c-original": "#A8B9CC",
  "cplusplus-plain": "#00599C",
  "csharp-plain": "#512BD4",
  "javascript-plain": "#F7DF1E",
  "spring-original": "#6DB33F",
  "hibernate-plain": "#BCAE79",
  "fastapi-plain": "#009688",
  "react-original": "#61DAFB",
  "android-plain": "#3DDC84",
  "apple-original": "#A2AAAD",
  "unity-plain": "#FFFFFF",
  "apachekafka-original": "#FFFFFF",
  "docker-plain": "#2496ED",
  "kubernetes-plain": "#326CE5",
  "amazonwebservices-plain-wordmark": "#FF9900",
  "postgresql-plain": "#4169E1",
  "mysql-original": "#4479A1",
  "liquibase-original": "#2962FF",
  "linux-plain": "#FCC624",
  "unix-original": null,
  "git-plain": "#F05032",
  "gradle-original": "#3AB5C4",
  "jenkins-plain": "#D24939",
  "cucumber-plain": "#23D96C",
  "selenium-original": "#43B02A",
  "html5-plain": "#E34F26",
  "css3-plain": "#1572B6",
};

function brandColorOf(name: string): string | null {
  if (name in BRAND) return BRAND[name];
  const folder = name.split("-")[0];
  if (!deviconColors) {
    const entries: DeviconEntry[] = JSON.parse(
      readFileSync(join(process.cwd(), "node_modules", "devicon", "devicon.json"), "utf8"),
    );
    deviconColors = new Map(entries.map((e) => [e.name, e.color]));
  }
  return deviconColors.get(folder) ?? null;
}

/** Relative luminance of a "#rgb" or "#rrggbb" colour (WCAG formula). */
function luminance(hex: string): number {
  let h = hex.replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function mix(hex: string, target: number, t: number): string {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  return (
    "#" +
    [0, 2, 4]
      .map((i) => Math.round(parseInt(full.slice(i, i + 2), 16) * (1 - t) + target * t))
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
  );
}

/** The brand colour, nudged toward black (light pill) or white (dark pill)
 *  just far enough to reach the minimum contrast; null if there is no colour. */
function fitted(brand: string | null, bg: string, toward: 0 | 255): string | null {
  if (!brand) return null;
  for (let t = 0; t <= 1; t += 0.05) {
    const c = mix(brand, toward, t);
    if (contrast(c, bg) >= MIN_CONTRAST) return c;
  }
  return null;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export function isValidIconName(name: string): boolean {
  return NAME_PATTERN.test(name);
}

/** The SVG file contents for one logo name, e.g. "java-plain". */
export function readIconSvg(name: string): string {
  if (!isValidIconName(name)) throw new Error(`Invalid icon name: ${name}`);
  return readFileSync(join(ICON_DIR, `${name}.svg`), "utf8");
}

/** Every logo name used in profile.json (each listed once). */
export function usedIconNames(): string[] {
  // Logos are the same in every language.
  return [...new Set(profileFor(DEFAULT_LOCALE).skills.flatMap((skill) => skill.logos ?? []))];
}

export type SkillIcon = {
  src: string; // URL of the SVG
  aspect: number; // width / height, so wide logos (the AWS wordmark) keep their shape
  // Brand colour shown on hover, per theme; null when it would be too faint
  // on that theme's pill (e.g. black Kafka on a dark pill), in which case
  // the logo keeps the text colour.
  brandDark: string | null;
  brandLight: string | null;
};

export function skillIcon(name: string): SkillIcon {
  const svg = readIconSvg(name);
  const viewBox = /viewBox="([\d.\s-]+)"/.exec(svg)?.[1].trim().split(/\s+/).map(Number);
  const aspect = viewBox && viewBox[3] > 0 ? viewBox[2] / viewBox[3] : 1;
  const brand = brandColorOf(name);
  return {
    src: `/skill-icons/${name}.svg`,
    aspect: Math.round(aspect * 1000) / 1000,
    brandDark: fitted(brand, PILL_BG.dark, 255),
    brandLight: fitted(brand, PILL_BG.light, 0),
  };
}
