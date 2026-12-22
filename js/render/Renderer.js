import { BOX_SIZE } from '../config.js';
import { CatPainter, Mood } from './CatPainter.js';

const MARGIN = 8; // world units around the box so ears can poke out; matches --margin in main.css
const MAX_PIXEL_RATIO = 3;

/** Draws the box's contents onto the canvas each frame. */
export class Renderer {
  #canvas;
  #ctx;
  #effects;
  #painter;

  constructor(canvas, effects) {
    this.#canvas = canvas;
    this.#ctx = canvas.getContext('2d');
    this.#effects = effects;
    this.#painter = new CatPainter(this.#ctx);
  }

  draw(box, time) {
    this.#prepareCanvas();
    for (const cat of box.cats) this.#shadow(cat);
    for (const cat of [...box.cats].sort((a, b) => a.y - b.y)) {
      const popIn = Math.min(1, 0.3 + cat.age * 6);
      this.#painter.draw({
        tier: cat.tier, x: cat.x, y: cat.y, angle: cat.angle,
        radius: cat.radius * popIn,
        mood: moodOf(cat, time),
      });
    }
    this.#effects.draw(this.#ctx);
  }

  #prepareCanvas() {
    const canvas = this.#canvas;
    const ctx = this.#ctx;
    const pixels = Math.round(canvas.clientWidth * Math.min(MAX_PIXEL_RATIO, devicePixelRatio || 1));
    if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
    const scale = pixels / (BOX_SIZE + 2 * MARGIN);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pixels, pixels);
    ctx.setTransform(scale, 0, 0, scale, MARGIN * scale, MARGIN * scale);
  }

  #shadow({ x, y, radius }) {
    this.#ctx.fillStyle = '#5a301033';
    this.#ctx.beginPath();
    this.#ctx.arc(x + 1.2, y + 1.6, radius, 0, 2 * Math.PI);
    this.#ctx.fill();
  }
}

function moodOf(cat, time) {
  if (cat.speed > 60) return Mood.STARTLED;
  if (cat.merged && cat.age < 0.7) return Mood.HAPPY;
  return (time + cat.id * 1.7) % 7 < 3.6 ? Mood.SLEEPY : Mood.AWAKE; // each cat naps on its own schedule
}
