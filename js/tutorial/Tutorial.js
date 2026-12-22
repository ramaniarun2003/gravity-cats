import { CAT_NAMES, PLACEMENT } from '../config.js';
import { Direction } from '../core/Direction.js';

const TURNS = 3; // guided turns before the player is left to it
// Eight points around a cat, written out so no trigonometry is needed.
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071]];
const WAYS = ['down', 'right', 'up', 'left'];

/**
 * A short tutorial played inside a real first game. For three turns it suggests a gap beside a
 * matching cat and a way to tip, and says what is happening. The player can ignore it or skip it.
 */
export class Tutorial {
  #game;
  #startTurn = 0;
  #merged = false;
  #onDone;
  active = false;
  target = null; // { x, y } the suggested gap for this turn
  flap = null; // the suggested way to tip

  constructor(game, onDone = () => {}) {
    this.#game = game;
    this.#onDone = onDone;
    game.on('merge', () => { this.#merged = true; });
    game.on('turnEnd', () => this.#plan());
    game.on('place', () => { if (this.active && this.#turn >= TURNS) this.skip(); });
  }

  start() {
    this.active = true;
    this.#startTurn = this.#game.turns;
    this.#merged = false;
    this.#plan();
  }

  /** Ends the tutorial, whether the player finished it or skipped it. */
  skip() {
    if (!this.active) return;
    this.active = false;
    this.target = this.flap = null;
    this.#onDone();
  }

  /** What to tell the player right now. */
  get message() {
    const game = this.#game;
    const name = CAT_NAMES[game.nextPiece.tier];
    if (this.#turn >= TURNS) return 'That is all there is to it. The game ends when the next cat fits nowhere. Good luck!';
    if (game.placement) return this.flap === null ? 'Now tip the box: tap a flap, or swipe.' : `Now tip the box ${WAYS[this.flap]}: tap the glowing flap, or swipe ${WAYS[this.flap]}.`;
    const where = this.target ? 'Tap the ring to put it beside its twin.' : 'Tap any gap to place it.';
    if (this.#turn === 0) return `Welcome! This is ${name}. ${where}`;
    if (this.#turn === 1) return `${this.#merged ? 'Two matching cats became a bigger one.' : 'Matching cats merge when they touch.'} Next is ${name}. ${where}`;
    return `Several merges in one tip multiply the score, and Next and Then show what is coming. ${where}`;
  }

  get #turn() {
    return this.#game.turns - this.#startTurn;
  }

  /** Looks for a free gap right beside a cat that matches the next one, and the tip that pushes them together. */
  #plan() {
    this.target = this.flap = null;
    const game = this.#game;
    if (!this.active || game.isOver || this.#turn >= TURNS) {
      if (this.active && game.isOver) this.skip();
      return;
    }
    const radius = game.nextRadius;
    for (const twin of game.box.cats) {
      if (twin.tier !== game.nextPiece.tier || twin.isHairball) continue;
      const reach = twin.fullRadius + radius - PLACEMENT.squeeze + 2 * PLACEMENT.grid;
      for (const [dx, dy] of AROUND) {
        const spot = game.box.nearestFit(twin.x + dx * reach, twin.y + dy * reach, radius, 1);
        if (!spot) continue;
        this.target = spot;
        this.flap = towards(spot, twin);
        return;
      }
    }
  }
}

/** The tip that slides a cat at "from" towards "to". */
function towards(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? Direction.RIGHT : Direction.LEFT;
  return dy > 0 ? Direction.DOWN : Direction.UP;
}
