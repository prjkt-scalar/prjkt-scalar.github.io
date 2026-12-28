import { clamp, createLoop, createTouch, isMotionReduced, smooth } from './motion';

// Sizes are in dots, except for EDGE and CENTER, which are parts of the picture's radius.
const DOTS = 40;
const OFF_RADIUS = 0.09;
const MIN_RADIUS = 0.27;
const MAX_RADIUS = 0.47;
const FULL_RADIUS = 0.75;
const TOUCH_SIZE = 7;
const MIN_TOUCH_PX = 40;
const EDGE = 0.16;
const CENTER = 0.76;
const HOLD_MS = 500;
const DISSOLVE_MS = 700;

function getLight(image: HTMLImageElement) {
  const context = new OffscreenCanvas(DOTS, DOTS).getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, DOTS, DOTS);
  context.drawImage(image, 0, 0, DOTS, DOTS);
  const { data } = context.getImageData(0, 0, DOTS, DOTS);
  return Array.from({ length: DOTS * DOTS }, (_, i) => {
    const [red, green, blue] = data.subarray(i * 4);
    return (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
  });
}

async function show(element: HTMLElement) {
  const image = element.querySelector('img')!;
  const canvas = element.querySelector('canvas')!;
  const context = canvas.getContext('2d')!;
  await new Promise<void>((resolve) => {
    new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      resolve();
    }).observe(element);
  });
  await image.decode();

  const middle = (DOTS - 1) / 2;
  const dots = getLight(image).map((value, i) => {
    const column = i % DOTS;
    const row = Math.floor(i / DOTS);
    const distance = Math.hypot(column - middle, row - middle) / (DOTS / 2);
    const inside = smooth(clamp((1 - distance) / EDGE));
    const center = smooth(clamp((CENTER - distance) / 0.3));
    return { value, column, row, distance, inside, center };
  });
  const wake = createLoop(draw);
  const touch = createTouch(canvas, canvas, wake);
  let ratio = 1;
  let pitch = 0;
  let start = isMotionReduced() ? 0 : performance.now();

  function layout() {
    pitch = element.clientWidth / DOTS;
    ratio = Math.min(2, devicePixelRatio);
    canvas.width = canvas.height = Math.round(element.clientWidth * ratio);
  }

  function draw(now: number, elapsed: number) {
    const isTouchMoving = touch.update(elapsed);
    const time = start ? now - start - HOLD_MS : Infinity;
    if (time > 2 * DISSOLVE_MS) start = 0;

    const isBlack = !!element.closest('[data-black]');
    const touchSize = Math.max(TOUCH_SIZE * pitch, MIN_TOUCH_PX);
    const field = new Path2D();
    const picture = new Path2D();
    for (const { value, column, row, distance, inside, center } of dots) {
      const x = (column + 0.5) * pitch;
      const y = (row + 0.5) * pitch;
      const reach = ((x - touch.x) ** 2 + (y - touch.y) ** 2) / touchSize ** 2;
      const touched = touch.level * Math.exp(-reach / 2);
      if (!inside) {
        addDot(field, x, y, OFF_RADIUS + 0.2 * touched);
        continue;
      }
      const tone = isBlack ? value : 1 - value;
      const dot = MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * tone;
      const rest = OFF_RADIUS + (dot - OFF_RADIUS) * inside;
      const whole = 1 - smooth(clamp((time - DISSOLVE_MS * (1 - distance)) / DISSOLVE_MS));
      const open = Math.max(whole, center, clamp(1.6 * touched)) * inside;
      addDot(picture, x, y, rest + (FULL_RADIUS - rest) * open);
    }

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, DOTS * pitch, DOTS * pitch);
    context.fillStyle = getComputedStyle(element).color;
    context.globalAlpha = 0.3;
    context.fill(field);
    context.globalAlpha = 1;
    context.save();
    context.clip(picture);
    context.drawImage(image, 0, 0, DOTS * pitch, DOTS * pitch);
    context.restore();
    return isTouchMoving || start > 0;
  }

  function addDot(path: Path2D, x: number, y: number, radius: number) {
    path.moveTo(x + radius * pitch, y);
    path.arc(x, y, radius * pitch, 0, 2 * Math.PI);
  }

  element.classList.add('ready');
  addEventListener('pageshow', wake);
  addEventListener('themechange', wake);
  new ResizeObserver(() => {
    layout();
    wake();
  }).observe(element);
}

document.querySelectorAll<HTMLElement>('.portrait').forEach(show);
