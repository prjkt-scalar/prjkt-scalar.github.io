export const getRings = (count: number, step: number, start: number) =>
  Array.from({ length: count }, (_, i) => {
    const inner = start + i * step;
    return { inner: 2 * inner, outer: 2 * (inner + step * (0.64 - (0.4 * i) / count)) };
  }).reverse();
