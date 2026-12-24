// Fonts per script. Geist is the site's text font for every language; scripts
// it does not cover get a matching typeface after it in the font stack.
// Next downloads all fonts at build time and serves them from this domain,
// so visitors never contact Google. The extra fonts are not preloaded: the
// browser only downloads a file when a page actually uses its letters, so
// Arabic is only fetched on Arabic pages.

import { Cairo, Fraunces, Geist, Geist_Mono } from "next/font/google";
import config from "./languages.json";

// MHC design language v3: Geist for text, Fraunces for headings (with an
// italic accent phrase), Geist Mono for small overlines and dates.
// "subsets" only decides which files are preloaded; the other subsets (for
// example latin-ext for Turkish letters) are still downloaded when a page
// uses them. Only Geist's basic Latin file is preloaded: every extra preload
// delays the first paint on slow phone connections.
const text = Geist({
  subsets: ["latin"],
  variable: "--font-text",
  display: "swap",
});

const display = Fraunces({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
  preload: false,
});

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
  preload: false,
});

// Arabic script (ar, ur): Cairo, a geometric Arabic typeface with the same
// weights as the text font.
const cairo = Cairo({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-script",
  display: "swap",
  preload: false,
});

// To support another script, add its font here, keyed by the "site" name in
// languages.json ("scripts"), for example for Hindi:
//   import { Noto_Sans_Devanagari } from "next/font/google";
//   const devanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], weight: [...], variable: "--font-script", preload: false });
//   and add  devanagari  to SCRIPT_FONTS below.
const SCRIPT_FONTS: Record<string, { variable: string }> = { cairo };

const scripts = config.scripts as Record<string, { site: string | null }>;

/** Class names for <html>: Geist everywhere, plus the font for the language's script. */
export function fontClassNames(script: string): string {
  const site = scripts[script]?.site;
  const extra = site ? SCRIPT_FONTS[site]?.variable : undefined;
  return [text.variable, display.variable, mono.variable, extra].filter(Boolean).join(" ");
}
