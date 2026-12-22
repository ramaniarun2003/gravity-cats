import { BOX_SIZE } from '../config.js';
import { DIRECTION_VECTORS } from '../core/Direction.js';

const STEP = 2.5; // world units per arrow key press
const FINE_STEP = 0.5;

/** Where the player is pointing while choosing a gap for the next cat. */
export class Aimer {
  x = BOX_SIZE / 2;
  y = BOX_SIZE / 2;
  active = false;
  #gap = -1; // which free gap G last jumped to
  byKeyboard = false; // keyboard aiming is described in words, since there is no pointer to look at

  pointTo({ x, y }) {
    this.x = x;
    this.y = y;
    this.active = true;
    this.byKeyboard = false;
  }

  /** Moves the aim with the keyboard. It starts from wherever it was last. */
  nudge(direction, fine = false) {
    const step = fine ? FINE_STEP : STEP;
    if (this.active) {
      this.x = clamp(this.x + DIRECTION_VECTORS[direction].x * step);
      this.y = clamp(this.y + DIRECTION_VECTORS[direction].y * step);
    }
    this.active = true;
    this.byKeyboard = true;
  }

  /**
   * Jumps to the next free gap, so a keyboard player never has to hunt for one in a crowded box.
   * @param spots {{x, y}[]} free gaps, from the game
   */
  jumpToNext(spots) {
    if (!spots.length) return;
    this.#gap = (this.#gap + 1) % spots.length;
    this.x = spots[this.#gap].x;
    this.y = spots[this.#gap].y;
    this.active = this.byKeyboard = true;
  }

  /** Where the aim is, as a place in the box: "Upper left", "Middle", "Lower right". */
  describe() {
    const row = this.y < BOX_SIZE / 3 ? 'Upper' : this.y > (2 * BOX_SIZE) / 3 ? 'Lower' : 'Middle';
    const column = this.x < BOX_SIZE / 3 ? 'left' : this.x > (2 * BOX_SIZE) / 3 ? 'right' : 'middle';
    return row === 'Middle' && column === 'middle' ? 'Middle of the box' : `${row} ${column}`;
  }

  hide() {
    this.active = false;
  }

  /**
   * Where the next cat would go if placed now.
   * @returns {{x: number, y: number, fits: boolean} | null} null while the player isn't aiming
   */
  target(game) {
    if (!this.active || !game.canPlace) return null;
    const spot = game.findSpot(this.x, this.y);
    return spot ? { ...spot, fits: true } : { x: this.x, y: this.y, fits: false };
  }
}

const clamp = (value) => Math.min(BOX_SIZE, Math.max(0, value));
