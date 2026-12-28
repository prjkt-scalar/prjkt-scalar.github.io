/**
 * Stroke widths of rings around a shape, like LogoRingsView: each ring is a wide stroke with a
 * narrower one cut out. Largest first, and thinner further out.
 */
export const getRings = (count: number, step: number, start: number) =>
  Array.from({ length: count }, (_, i) => {
    const inner = start + i * step;
    return { inner: 2 * inner, outer: 2 * (inner + step * (0.64 - (0.4 * i) / count)) };
  }).reverse();
