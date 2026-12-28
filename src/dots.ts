// The digits of DotClockView in android_frameworks_base.

const GLYPH_ROWS = 7;
const LINE_GAP = 2;

// One bitmask per row
const COLON = { columns: 1, rows: [0x0, 0x0, 0x1, 0x0, 0x1, 0x0, 0x0] };
const DIGITS = [
  [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  [0x0e, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1f],
  [0x0e, 0x11, 0x01, 0x06, 0x01, 0x11, 0x0e],
  [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  [0x0e, 0x10, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  [0x1f, 0x01, 0x02, 0x04, 0x04, 0x04, 0x04],
  [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x01, 0x0e],
].map((rows) => ({ columns: 5, rows }));

/** Returns the lit dots of a time such as "9:41", or of ["9", "41"] on two lines. */
export function toGrid(lines: string[]) {
  const glyphs = lines.map((line) => [...line].map((c) => (c === ':' ? COLON : DIGITS[+c])));
  const widths = glyphs.map((line) => line.reduce((sum, g) => sum + g.columns, line.length - 1));
  const columns = Math.max(...widths);
  const rows = lines.length * (GLYPH_ROWS + LINE_GAP) - LINE_GAP;
  const lit: [column: number, row: number][] = [];
  glyphs.forEach((line, i) => {
    let left = Math.floor((columns - widths[i]) / 2);
    for (const glyph of line) {
      glyph.rows.forEach((mask, row) => {
        for (let x = 0; x < glyph.columns; x++) {
          if ((mask >> (glyph.columns - 1 - x)) & 1) {
            lit.push([left + x, i * (GLYPH_ROWS + LINE_GAP) + row]);
          }
        }
      });
      left += glyph.columns + 1;
    }
  });
  return { columns, rows, lit };
}
