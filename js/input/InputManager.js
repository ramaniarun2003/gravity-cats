import { Direction } from '../core/Direction.js';
import { Emitter } from '../core/Emitter.js';

const KEYS = {
  ArrowDown: Direction.DOWN, ArrowRight: Direction.RIGHT, ArrowUp: Direction.UP, ArrowLeft: Direction.LEFT,
  s: Direction.DOWN, d: Direction.RIGHT, w: Direction.UP, a: Direction.LEFT,
};
const SWIPE_DISTANCE = 26; // pixels
const CLICK_GUARD = 400; // ms after a swipe in which a flap click is ignored

/**
 * Turns keys, swipes and buttons into game commands.
 * Events: tip(direction), undo, restart, toggleSound, copyResult
 */
export class InputManager extends Emitter {
  #swipeStart = null;
  #lastSwipe = -Infinity;

  constructor(root = document) {
    super();
    this.#listenToKeys();
    this.#listenToSwipes(root.querySelector('.play-area'));
    for (const flap of root.querySelectorAll('[data-direction]')) {
      flap.addEventListener('click', () => {
        if (performance.now() - this.#lastSwipe > CLICK_GUARD) this.emit('tip', Number(flap.dataset.direction));
      });
    }
    for (const button of root.querySelectorAll('[data-command]')) {
      button.addEventListener('click', () => this.emit(button.dataset.command));
    }
  }

  #listenToKeys() {
    addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const direction = KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key];
      if (direction === undefined) return;
      event.preventDefault();
      if (!event.repeat) this.emit('tip', direction);
    });
  }

  #listenToSwipes(area) {
    const stop = () => { this.#swipeStart = null; };
    area.addEventListener('pointerdown', (event) => {
      this.#swipeStart = { x: event.clientX, y: event.clientY };
    });
    addEventListener('pointermove', (event) => {
      if (!this.#swipeStart) return;
      const dx = event.clientX - this.#swipeStart.x;
      const dy = event.clientY - this.#swipeStart.y;
      if (Math.hypot(dx, dy) < SWIPE_DISTANCE) return;
      stop();
      this.#lastSwipe = performance.now();
      this.emit('tip', swipeDirection(dx, dy));
    });
    addEventListener('pointerup', stop);
    addEventListener('pointercancel', stop);
  }
}

function swipeDirection(dx, dy) {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? Direction.RIGHT : Direction.LEFT;
  return dy > 0 ? Direction.DOWN : Direction.UP;
}
