import { BOX_SIZE } from '../config.js';
import { DIRECTION_VECTORS } from '../core/Direction.js';

const STEP = 2.5; // world units per arrow key press
const FINE_STEP = 0.5;

/** Where the player is pointing while choosing a gap for the next cat. */
export class Aimer {
  x = BOX_SIZE / 2;
  y = BOX_SIZE / 2;
  active = false;

  pointTo({ x, y }) {
    this.x = x;
    this.y = y;
    this.active = true;
  }

  /** Moves the aim with the keyboard. It starts from wherever it was last. */
  nudge(direction, fine = false) {
    const step = fine ? FINE_STEP : STEP;
    if (this.active) {
      this.x = clamp(this.x + DIRECTION_VECTORS[direction].x * step);
      this.y = clamp(this.y + DIRECTION_VECTORS[direction].y * step);
    }
    this.active = true;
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
