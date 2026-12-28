const RISE_MS = 200;
const FADE_MS = 900;

export const clamp = (value: number) => Math.min(1, Math.max(0, value));
export const smooth = (value: number) => value * value * (3 - 2 * value);
export const isMotionReduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Returns a function that starts calling `draw` every frame, until `draw` returns false. */
export function createLoop(draw: (now: number, elapsed: number) => boolean) {
  let frame = 0;
  let last = 0;
  function run(now: number) {
    const elapsed = Math.max(0, now - last);
    last = now;
    frame = draw(now, elapsed) ? requestAnimationFrame(run) : 0;
  }
  return () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(run);
  };
}

/** Follows the pointer over `area`. Positions are relative to `canvas`. */
export function createTouch(canvas: HTMLElement, area: HTMLElement, wake: () => void) {
  let isActive = false;
  // A tap is shorter than the rise, so the level always gets to the top first.
  let isRising = false;
  const touch = {
    x: 0,
    y: 0,
    level: 0,
    /** Returns whether the level is still changing. */
    update(elapsed: number) {
      touch.level = clamp(touch.level + (isRising ? elapsed / RISE_MS : -elapsed / FADE_MS));
      if (touch.level === 1) isRising = isActive;
      return isRising ? touch.level < 1 : touch.level > 0;
    },
  };

  function follow(event: PointerEvent) {
    const box = canvas.getBoundingClientRect();
    touch.x = event.clientX - box.left;
    touch.y = event.clientY - box.top;
    isActive = isRising = true;
    wake();
  }
  function release() {
    isActive = false;
    wake();
  }
  area.addEventListener('pointermove', follow);
  area.addEventListener('pointerdown', follow);
  area.addEventListener('pointerleave', release);
  area.addEventListener('pointercancel', release);
  return touch;
}
