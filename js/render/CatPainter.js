import { COATS, OUTLINE } from './coats.js';

export const Mood = Object.freeze({ SLEEPY: 'sleepy', HAPPY: 'happy', AWAKE: 'awake', STARTLED: 'startled', GRUMPY: 'grumpy' });

const SIDES = [-1, 1];
const FULL_TURN = 2 * Math.PI;
const OUTLINE_WIDTH = 0.065;

/** Draws cats in code. Each is drawn at radius 1 around the origin, then scaled. */
export class CatPainter {
  #ctx;

  constructor(ctx) {
    this.#ctx = ctx;
  }

  draw({ tier, x, y, radius, angle = 0, mood = Mood.AWAKE }) {
    const ctx = this.#ctx;
    const coat = COATS[tier];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(radius, radius);
    ctx.lineJoin = ctx.lineCap = 'round';
    this.#ears(coat);
    this.#body(coat);
    this.#cheeks();
    for (const side of SIDES) this.#eye(side, coat, mood);
    this.#noseAndMouth(coat, mood);
    if (coat.crown) this.#crown();
    ctx.restore();
  }

  #ears({ fur, outerEar = fur, innerEar }) {
    const ctx = this.#ctx;
    this.#useOutline();
    for (const side of SIDES) {
      ctx.beginPath();
      ctx.moveTo(side * 0.86, -0.42);
      ctx.quadraticCurveTo(side * 0.93, -1.02, side * 0.8, -1.12);
      ctx.quadraticCurveTo(side * 0.5, -1.08, side * 0.2, -0.9);
      ctx.closePath();
      ctx.fillStyle = outerEar;
      ctx.fill();
      ctx.stroke();
      this.#polygon([[side * 0.76, -0.6], [side * 0.75, -0.96], [side * 0.42, -0.82]], innerEar);
    }
  }

  #body(coat) {
    const ctx = this.#ctx;
    this.#traceBody(coat);
    ctx.fillStyle = coat.fur;
    ctx.fill();
    ctx.save();
    ctx.clip();
    this.#markings(coat);
    this.#shade();
    ctx.restore();
    this.#useOutline();
    this.#traceBody(coat);
    ctx.stroke();
  }

  #traceBody({ fluffy }) {
    const ctx = this.#ctx;
    ctx.beginPath();
    if (!fluffy) {
      ctx.arc(0, 0, 0.965, 0, FULL_TURN);
      return;
    }
    const tufts = 28;
    ctx.moveTo(0.93, 0);
    for (let i = 1; i <= tufts; i++) {
      const end = (i / tufts) * FULL_TURN;
      const tip = end - Math.PI / tufts;
      ctx.quadraticCurveTo(Math.cos(tip) * 1.04, Math.sin(tip) * 1.04, Math.cos(end) * 0.93, Math.sin(end) * 0.93);
    }
  }

  #markings({ cap, patches, mask, bib, muzzle, stripes, boldStripes, galaxy }) {
    if (cap) this.#oval(0, -0.95, 0.75, 0.5, cap);
    if (patches) {
      this.#oval(-0.62, -0.55, 0.55, 0.5, patches[0]);
      this.#oval(0.7, 0.75, 0.45, 0.4, patches[0]);
      this.#oval(0.68, -0.62, 0.46, 0.42, patches[1]);
    }
    if (mask) this.#oval(0, 0.12, 0.62, 0.5, mask);
    if (bib) this.#oval(0, 0.95, 0.5, 0.5, bib);
    if (muzzle) for (const side of SIDES) this.#oval(side * 0.17, 0.27, 0.28, 0.22, muzzle);
    if (stripes) this.#stripes(stripes, boldStripes ? 0.13 : 0.1);
    if (galaxy) this.#galaxy();
  }

  #stripes(colour, width) {
    const ctx = this.#ctx;
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(0, -0.95);
    ctx.lineTo(0, -0.52);
    for (const side of SIDES) {
      ctx.moveTo(side * 0.24, -0.92);
      ctx.lineTo(side * 0.2, -0.6);
      for (const height of [0.02, 0.3, 0.58]) {
        ctx.moveTo(side, height - 0.06);
        ctx.lineTo(side * 0.7, height);
      }
    }
    ctx.stroke();
  }

  #galaxy() {
    const ctx = this.#ctx;
    const sky = ctx.createLinearGradient(-1, -1, 1, 1);
    sky.addColorStop(0, '#2a3fae');
    sky.addColorStop(0.55, '#6a35b0');
    sky.addColorStop(1, '#e0559f');
    ctx.fillStyle = sky;
    ctx.fillRect(-1, -1, 2, 2);
    for (let i = 0; i < 26; i++) {
      const size = 0.014 + (i % 4) * 0.009;
      this.#oval(Math.sin(i * 7.3) * 0.92, Math.cos(i * 4.1) * 0.92, size, size, '#ffffff');
    }
  }

  /** A crescent of shadow on the side away from the light. */
  #shade() {
    const ctx = this.#ctx;
    ctx.fillStyle = '#2b12081f';
    ctx.beginPath();
    ctx.arc(0, 0, 1.1, 0, FULL_TURN);
    ctx.arc(-0.13, -0.17, 1.02, 0, FULL_TURN, true);
    ctx.fill('evenodd');
  }

  #cheeks() {
    for (const side of SIDES) this.#oval(side * 0.6, 0.24, 0.15, 0.09, '#ff7f8a66');
  }

  #eye(side, { lightEyes }, mood) {
    const ctx = this.#ctx;
    const x = side * 0.37;
    if (mood === Mood.SLEEPY || mood === Mood.HAPPY) {
      ctx.strokeStyle = lightEyes ? '#ffffff' : OUTLINE;
      ctx.lineWidth = 0.075;
      ctx.beginPath();
      if (mood === Mood.SLEEPY) ctx.arc(x, -0.06, 0.13, 0.3, Math.PI - 0.3);
      else ctx.arc(x, 0.06, 0.14, Math.PI + 0.3, -0.3);
      ctx.stroke();
      return;
    }
    const size = mood === Mood.STARTLED ? 0.19 : 0.14;
    if (mood === Mood.STARTLED || lightEyes) {
      this.#oval(x, -0.02, size, size * 1.1, '#ffffff');
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 0.04;
      ctx.stroke();
      this.#oval(x, -0.02, size * 0.55, size * 0.7, OUTLINE);
    } else {
      this.#oval(x, -0.02, size, size * 1.1, OUTLINE);
      this.#oval(x - 0.04, -0.07, 0.045, 0.045, '#ffffff');
    }
    if (mood === Mood.GRUMPY) {
      // A heavy brow sloping down towards the nose.
      ctx.strokeStyle = lightEyes ? '#ffffff' : OUTLINE;
      ctx.lineWidth = 0.09;
      ctx.beginPath();
      ctx.moveTo(side * 0.16, -0.16);
      ctx.lineTo(side * 0.56, -0.33);
      ctx.stroke();
    }
  }

  #noseAndMouth({ lightEyes, muzzle }, mood) {
    const ctx = this.#ctx;
    this.#polygon([[-0.08, 0.13], [0.08, 0.13], [0, 0.21]], '#ef6f86');
    ctx.strokeStyle = lightEyes && !muzzle ? '#ffffff' : OUTLINE;
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    if (mood === Mood.STARTLED) {
      ctx.ellipse(0, 0.36, 0.07, 0.09, 0, 0, FULL_TURN);
    } else if (mood === Mood.GRUMPY) {
      ctx.moveTo(-0.17, 0.4);
      ctx.quadraticCurveTo(0, 0.26, 0.17, 0.4);
    } else {
      ctx.moveTo(-0.18, 0.27);
      ctx.quadraticCurveTo(-0.09, 0.38, 0, 0.25);
      ctx.quadraticCurveTo(0.09, 0.38, 0.18, 0.27);
    }
    ctx.stroke();
  }

  #crown() {
    const points = [[-0.28, -0.8], [-0.34, -1.17], [-0.14, -1], [0, -1.24], [0.14, -1], [0.34, -1.17], [0.28, -0.8]];
    this.#polygon(points, '#ffd34d');
    this.#useOutline();
    this.#ctx.stroke();
  }

  #useOutline() {
    this.#ctx.strokeStyle = OUTLINE;
    this.#ctx.lineWidth = OUTLINE_WIDTH;
  }

  #oval(x, y, radiusX, radiusY, colour) {
    const ctx = this.#ctx;
    ctx.beginPath();
    ctx.ellipse(x, y, radiusX, radiusY, 0, 0, FULL_TURN);
    ctx.fillStyle = colour;
    ctx.fill();
  }

  #polygon(points, colour) {
    const ctx = this.#ctx;
    ctx.beginPath();
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  }
}
