import { toGrid } from './dots';

// The size of the large lock screen clock
const COLUMNS = 11;
const ROWS = 16;
const SVG = 'http://www.w3.org/2000/svg';
const time = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit', numberingSystem: 'latn' });
const date = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' });

const clocks = [...document.querySelectorAll('.phone .dots')].map((svg) =>
  Array.from({ length: COLUMNS * ROWS }, (_, i) => {
    const column = i % COLUMNS;
    const row = Math.floor(i / COLUMNS);
    const dot = document.createElementNS(SVG, 'circle');
    dot.setAttribute('cx', String(column + 0.5));
    dot.setAttribute('cy', String(row + 0.5));
    dot.style.transitionDelay = `${(column + row) * 14}ms`;
    svg.append(dot);
    return dot;
  }),
);

function tick() {
  const now = new Date();
  const parts = time.formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)!.value;
  const { lit } = toGrid([get('hour'), get('minute').padStart(2, '0')]);
  const isLit = new Set(lit.map(([column, row]) => row * COLUMNS + column));
  for (const dots of clocks) dots.forEach((dot, i) => dot.classList.toggle('lit', isLit.has(i)));
  for (const element of document.querySelectorAll('.phone time')) element.textContent = date.format(now);
  setTimeout(tick, 60_000 - (Date.now() % 60_000));
}
// The next frame, so the first time cascades in too.
requestAnimationFrame(() => requestAnimationFrame(tick));
