// The screen-off animations of ElectronBeam in android_frameworks_base.

import { isMotionReduced } from './motion';

const screen = document.querySelector<HTMLElement>('#screen')!;
const root = document.documentElement;

function getFrames(name: string): Keyframe[] {
  // The page is taller than the window, so work on the part that is visible.
  const top = scrollY;
  const middle = top + innerHeight / 2;
  const below = screen.offsetHeight - middle;
  const view = `inset(${top}px 0 ${below - innerHeight / 2}px)`;
  screen.style.transformOrigin = `50% ${middle}px`;
  screen.style.setProperty('--below', `${below - innerHeight / 2}px`);

  switch (name) {
    case 'crt':
      return [
        { clipPath: view, transform: 'none', filter: 'brightness(1)' },
        { clipPath: view, transform: 'scale(1, 0.004)', filter: 'brightness(3)', offset: 0.6 },
        { clipPath: view, transform: 'scale(0, 0.004)', filter: 'brightness(3)' },
      ];
    case 'iris': {
      const radius = Math.hypot(innerWidth, innerHeight) / 2;
      return [radius, 0].map((r) => ({ clipPath: `circle(${r}px at 50% ${middle}px)` }));
    }
    case 'gray':
      return [
        { filter: 'grayscale(0) brightness(1)' },
        { filter: 'grayscale(0.5) brightness(1)', offset: 0.35 },
        { filter: 'grayscale(1) brightness(0.5)', offset: 0.65 },
        { filter: 'grayscale(1) brightness(0)' },
      ];
    case 'shutter':
      return [
        { clipPath: view, filter: 'brightness(1)' },
        { clipPath: `inset(${middle}px 0 ${below}px)`, filter: 'brightness(0.6)' },
      ];
    default:
      return [{ opacity: 1 }, { opacity: 0 }];
  }
}

async function turnOff(name: string) {
  if (root.classList.contains('off')) return;
  const frames = getFrames(isMotionReduced() ? 'fade' : name);
  root.classList.add('off');
  const off = screen.animate(frames, { duration: 550, easing: 'ease-in', fill: 'forwards' });
  await off.finished;
  await new Promise((resolve) => setTimeout(resolve, 600));
  off.cancel();
  await screen.animate([{ opacity: 0 }, { opacity: 1 }], 350).finished;
  root.classList.remove('off');
  screen.style.removeProperty('--below');
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-screen-off]')) {
  button.addEventListener('click', () => turnOff(button.dataset.screenOff!));
}
