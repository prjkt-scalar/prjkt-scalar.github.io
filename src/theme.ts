import { isMotionReduced } from './motion';

const root = document.documentElement;
const button = document.querySelector('.theme')!;

function showState() {
  button.setAttribute('aria-pressed', String(root.hasAttribute('data-black')));
}

function swap() {
  const isBlack = root.toggleAttribute('data-black');
  showState();
  dispatchEvent(new Event('themechange'));
  try {
    localStorage.black = isBlack;
  } catch {
    // Storage is blocked, so the theme lasts until the next page.
  }
}

button.addEventListener('click', async () => {
  if (isMotionReduced() || !document.startViewTransition) {
    swap();
    return;
  }
  root.classList.add('swapping');
  await document.startViewTransition(swap).finished;
  root.classList.remove('swapping');
});
addEventListener('pageshow', showState);
showState();
