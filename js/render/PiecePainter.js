import { HAIRBALL } from '../config.js';
import { CatPainter, Mood } from './CatPainter.js';
import { OUTLINE } from './coats.js';
import { HairballPainter } from './HairballPainter.js';

const FULL_TURN = 2 * Math.PI;
const URGENT = 2; // turns left at which the countdown badge turns red

/** Draws anything that can be in the box or the queue: a cat, a grumpy cat with its countdown, or a hairball. */
export class PiecePainter {
  #ctx;
  #cats;
  #hairballs;

  constructor(ctx) {
    this.#ctx = ctx;
    this.#cats = new CatPainter(ctx);
    this.#hairballs = new HairballPainter(ctx);
  }

  /** @param piece {{tier: number, grumpy?: number}} */
  draw(piece, { x, y, radius, angle = 0, mood = Mood.AWAKE }) {
    if (piece.tier === HAIRBALL) {
      this.#hairballs.draw({ x, y, radius, angle });
      return;
    }
    this.#cats.draw({ tier: piece.tier, x, y, radius, angle, mood: piece.grumpy ? Mood.GRUMPY : mood });
    if (piece.grumpy) this.#countdown(piece.grumpy, x + radius * 0.72, y - radius * 0.72, Math.max(radius * 0.36, 3));
  }

  /** The number of turns a grumpy cat has left. The number carries the meaning; the colour only adds urgency. */
  #countdown(turns, x, y, size) {
    const ctx = this.#ctx;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, size, 0, FULL_TURN);
    ctx.fillStyle = turns <= URGENT ? '#d92d20' : OUTLINE;
    ctx.fill();
    ctx.lineWidth = size * 0.22;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `${size * 1.35}px "Titan One", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(turns), x, y + size * 0.08);
    ctx.restore();
  }
}
