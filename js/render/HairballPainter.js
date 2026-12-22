import { OUTLINE } from './coats.js';

const FULL_TURN = 2 * Math.PI;
const TUFTS = 11;
const FUR = '#9a8770';
const STRAND = '#6f5f4c';
const LIGHT_STRAND = '#c4b39a';
// Loose strands, as [x, y, radius, start, end]: arcs that cross each other like a tangle.
const STRANDS = [
  [-0.15, 0.1, 0.55, 3.4, 5.6],
  [0.2, -0.1, 0.5, 0.3, 2.6],
  [0.05, 0.25, 0.42, 3.9, 6.2],
  [-0.25, -0.2, 0.36, 0.9, 3.3],
  [0.3, 0.3, 0.3, 2.6, 5.0],
];

/** Draws a hairball in code: a tangled, tufty ball with no face, so it can't be mistaken for a cat. */
export class HairballPainter {
  #ctx;

  constructor(ctx) {
    this.#ctx = ctx;
  }

  draw({ x, y, radius, angle = 0 }) {
    const ctx = this.#ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(radius, radius);
    ctx.lineJoin = ctx.lineCap = 'round';

    // A spiky outline: each tuft pokes out between two points on the circle.
    ctx.beginPath();
    ctx.moveTo(0.86, 0);
    for (let i = 1; i <= TUFTS; i++) {
      const end = (i / TUFTS) * FULL_TURN;
      const tip = end - Math.PI / TUFTS;
      ctx.quadraticCurveTo(Math.cos(tip) * 1.16, Math.sin(tip) * 1.16, Math.cos(end) * 0.86, Math.sin(end) * 0.86);
    }
    ctx.fillStyle = FUR;
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 0.075;
    ctx.stroke();

    ctx.lineWidth = 0.07;
    STRANDS.forEach(([strandX, strandY, strandRadius, start, end], index) => {
      ctx.strokeStyle = index % 2 ? LIGHT_STRAND : STRAND;
      ctx.beginPath();
      ctx.arc(strandX, strandY, strandRadius, start, end);
      ctx.stroke();
    });
    ctx.restore();
  }
}
