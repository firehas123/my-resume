// Tests for scripts/lib/pdf-text.mjs (the ligature check of the CV PDFs).
import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateSync } from "node:zlib";
import { assertPlainText, multiCharGlyphs } from "./lib/pdf-text.mjs";

const cmap = (body) => `/CIDInit /ProcSet findresource begin\nbegincmap\n1 beginbfrange\n${body}\nendbfrange\nendcmap`;
const pdf = (streamText) => Buffer.concat([Buffer.from("1 0 obj\n<< /Filter /FlateDecode >>\nstream\n", "latin1"), deflateSync(streamText), Buffer.from("\nendstream\nendobj\n", "latin1")]);

test("finds ligatures in a ToUnicode map (as in the old CV: fi, ff, tt)", () => {
  const file = pdf(cmap("<0000> <0004> [<0043> <0066 0069> <0066 0066> <0074 0074> <0061>]"));
  assert.deepEqual(multiCharGlyphs(file), ["fi", "ff", "tt"]);
  assert.throws(() => assertPlainText(file, "cv.pdf"), /ligatures \(fi, ff, tt\)/);
});

test("a map with one character per glyph is clean", () => {
  const file = pdf(cmap("<0000> <0002> [<0043> <0068> <00e4>]\n<0003> <0005> <0041>"));
  assert.deepEqual(multiCharGlyphs(file), []);
  assert.doesNotThrow(() => assertPlainText(file, "cv.pdf"));
});

test("a surrogate pair is one character, not a ligature", () => {
  assert.deepEqual(multiCharGlyphs(pdf(cmap("<0000> <0000> [<D83D DE00>]"))), []);
});
