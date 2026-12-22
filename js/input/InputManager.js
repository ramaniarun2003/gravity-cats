import { BOX_SIZE } from '../config.js';
import { Direction } from '../core/Direction.js';
import { Emitter } from '../core/Emitter.js';

const ARROWS = {
  ArrowDown: Direction.DOWN, ArrowRight: Direction.RIGHT, ArrowUp: Direction.UP, ArrowLeft: Direction.LEFT,
  s: Direction.DOWN, d: Direction.RIGHT, w: Direction.UP, a: Direction.LEFT,
};
const COMMAND_KEYS = { Enter: 'confirm', ' ': 'confirm', Escape: 'cancel', Backspace: 'cancel', u: 'undo', g: 'nextGap' };
const SWIPE_DISTANCE = 26; // pixels
const CLICK_GUARD = 400; // ms after a swipe in which a flap click is ignored

/**
 * Turns keys, taps, swipes and buttons into commands. It doesn't know the rules:
 * main.js decides whether an arrow key moves the aim or tips the box.
 *
 * Events: arrow({direction, fine, repeat}), confirm, cancel, aim({x, y}), aimEnd, place({x, y}),
 *         tip(direction), undo, nextGap, plus one event per data-command button, named by its value.
 *
 * Game keys only work while "active" is true, so they do nothing on the home and profile screens.
 */
export class InputManager extends Emitter {
  #box;
  #press = null;
  #lastSwipe = -Infinity;
  active = true;

  constructor(root = document) {
    super();
    this.#box = root.querySelector('.box');
    this.#listenToKeys();
    this.#listenToPointer(root.querySelector('.play-area'));
    for (const flap of root.querySelectorAll('[data-direction]')) {
      flap.addEventListener('click', (event) => {
        if (event.detail > 0) flap.blur(); // after a mouse click, keep Enter free for placing cats
        if (performance.now() - this.#lastSwipe > CLICK_GUARD) this.emit('tip', Number(flap.dataset.direction));
      });
    }
    // One listener for every command button, including ones added to the page later.
    root.addEventListener('click', (event) => {
      const button = event.target.closest?.('[data-command]');
      if (button && !button.disabled) this.emit(button.dataset.command, button);
    });
  }

  #listenToKeys() {
    addEventListener('keydown', (event) => {
      if (!this.active || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target.closest?.('dialog, input, textarea, select')) return; // typing, or a dialog is open
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const direction = ARROWS[key];
      if (direction !== undefined) {
        event.preventDefault();
        this.emit('arrow', { direction, fine: event.shiftKey, repeat: event.repeat });
        return;
      }
      const command = COMMAND_KEYS[key];
      if (!command || event.repeat) return;
      if (event.target.closest?.('button, a, input, select, textarea')) return; // let the control have its key
      event.preventDefault();
      this.emit(command);
    });
  }

  /** A tap in the box places the cat, a longer drag anywhere tips the box, and a mouse aims by hovering. */
  #listenToPointer(area) {
    area.addEventListener('pointerdown', (event) => {
      if (!this.active) return;
      const point = this.#toBox(event);
      this.#press = { x: event.clientX, y: event.clientY, inBox: point !== null };
      if (point) this.emit('aim', point);
    });
    addEventListener('pointermove', (event) => {
      const point = this.#toBox(event);
      if (!this.#press) {
        if (this.active && event.pointerType === 'mouse') this.emit(point ? 'aim' : 'aimEnd', point);
        return;
      }
      const dx = event.clientX - this.#press.x;
      const dy = event.clientY - this.#press.y;
      if (Math.hypot(dx, dy) < SWIPE_DISTANCE) {
        if (point && this.#press.inBox) this.emit('aim', point);
        return;
      }
      this.#press = null;
      this.#lastSwipe = performance.now();
      this.emit('tip', swipeDirection(dx, dy));
    });
    addEventListener('pointerup', (event) => {
      const point = this.#toBox(event);
      if (this.#press?.inBox && point) this.emit('place', point);
      this.#press = null;
    });
    addEventListener('pointercancel', () => { this.#press = null; });
  }

  /** Converts a pointer position to box units, or null when it is outside the box. */
  #toBox(event) {
    const { left, top, width, height } = this.#box.getBoundingClientRect();
    const x = ((event.clientX - left) / width) * BOX_SIZE;
    const y = ((event.clientY - top) / height) * BOX_SIZE;
    return x >= 0 && x <= BOX_SIZE && y >= 0 && y <= BOX_SIZE ? { x, y } : null;
  }
}

function swipeDirection(dx, dy) {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? Direction.RIGHT : Direction.LEFT;
  return dy > 0 ? Direction.DOWN : Direction.UP;
}
