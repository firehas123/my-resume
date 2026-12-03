// The text layer of the generated PDFs: what a job portal or applicant-tracking
// system reads when it "parses" a CV. Tested in scripts/pdf-text.test.mjs.
//
// Manrope draws "fi", "ff" and "tt" as one joined glyph (a ligature). The PDF
// then maps that one glyph back to two letters, and many CV parsers keep only
// one of them: "Chattha" became "Chatha", "firehas123" became "frehas123".
// So the CVs switch ligatures off (NO_LIGATURES) and the build checks every
// Latin-script PDF with assertPlainText(): each glyph must stand for exactly
// one character.

import { inflateSync } from "node:zlib";

/** react-pdf style value: OpenType ligature features off (one glyph per letter). */
export const NO_LIGATURES = { liga: false, clig: false, dlig: false };

/**
 * The texts that a single glyph stands for, where that is more than one
 * character (a ligature), from every ToUnicode map in the PDF. [] = clean.
 */
export function multiCharGlyphs(pdf) {
  const raw = Buffer.isBuffer(pdf) ? pdf.toString("latin1") : pdf;
  const found = [];
  for (const match of raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
    let text;
    try {
      text = inflateSync(Buffer.from(match[1], "latin1")).toString("latin1");
    } catch {
      text = match[1]; // not compressed (or not deflate): look at it as is
    }
    if (!/begincmap/.test(text) || !/(beginbfchar|beginbfrange)/.test(text)) continue;
    // Destination values: <0066 0069> or <00660069> = two UTF-16 units = "fi".
    for (const [, hex] of text.matchAll(/<([0-9a-fA-F\s]{5,})>/g)) {
      const digits = hex.replace(/\s+/g, "");
      if (digits.length <= 4 || digits.length % 4 !== 0) continue;
      const units = digits.match(/.{4}/g).map((unit) => parseInt(unit, 16));
      const value = String.fromCharCode(...units);
      // A surrogate pair is one character (e.g. an emoji), not a ligature.
      if ([...value].length > 1) found.push(value);
    }
  }
  return found;
}

/** Throws when the PDF maps a glyph to several characters. */
export function assertPlainText(pdf, name) {
  const found = multiCharGlyphs(pdf);
  if (found.length) {
    throw new Error(`${name}: the text layer has ligatures (${[...new Set(found)].join(", ")}); CV parsers would misread it.`);
  }
}
