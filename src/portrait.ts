// Breaks the edge of a picture into dots, like the Dots music cover in SystemUI.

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

/** Returns how light the picture is at each dot, from 0 to 1. */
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
  await image.decode();

  const light = getLight(image);
  const wake = createLoop(draw);
  const touch = createTouch(canvas, canvas, wake);
  let pitch = 0;
  let start = isMotionReduced() ? 0 : performance.now();

  function layout() {
    pitch = element.clientWidth / DOTS;
    canvas.width = canvas.height = Math.round(element.clientWidth * devicePixelRatio);
  }

  function draw(now: number, elapsed: number) {
    const isTouchMoving = touch.update(elapsed);
    const time = start ? now - start - HOLD_MS : Infinity;
    if (time > 2 * DISSOLVE_MS) start = 0;

    const isBlack = document.documentElement.hasAttribute('data-black');
    const touchSize = Math.max(TOUCH_SIZE * pitch, MIN_TOUCH_PX);
    const field = new Path2D();
    const picture = new Path2D();
    light.forEach((value, i) => {
      const column = i % DOTS;
      const row = Math.floor(i / DOTS);
      const x = (column + 0.5) * pitch;
      const y = (row + 0.5) * pitch;
      const reach = Math.hypot(x - touch.x, y - touch.y) / touchSize;
      const touched = touch.level * Math.exp((-reach * reach) / 2);

      const middle = (DOTS - 1) / 2;
      const distance = Math.hypot(column - middle, row - middle) / (DOTS / 2);
      const inside = smooth(clamp((1 - distance) / EDGE));
      if (!inside) {
        addDot(field, x, y, OFF_RADIUS + 0.2 * touched);
        return;
      }
      const tone = isBlack ? value : 1 - value;
      const dot = MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * tone;
      const rest = OFF_RADIUS + (dot - OFF_RADIUS) * inside;
      // Starts whole, then breaks up from the edge inward.
      const whole = 1 - smooth(clamp((time - DISSOLVE_MS * (1 - distance)) / DISSOLVE_MS));
      const center = smooth(clamp((CENTER - distance) / 0.3));
      const open = Math.max(whole, center, clamp(1.6 * touched)) * inside;
      addDot(picture, x, y, rest + (FULL_RADIUS - rest) * open);
    });

    context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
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
