import { BOX_SIZE } from '../config.js';
import { DIRECTION_VECTORS } from '../core/Direction.js';
import { Mood } from './CatPainter.js';
import { PiecePainter } from './PiecePainter.js';

const MARGIN = 8; // world units around the box so ears can poke out; matches --margin in main.css
const MAX_PIXEL_RATIO = 3;
const FULL_TURN = 2 * Math.PI;
const OUTLINE = '#33201a';
const SQUASH = { landingSpeed: 110, amount: 0.2, time: 0.24 }; // a cat that stops this fast flattens, then springs back
const GHOST = {
  fits: { ring: '#ffffff', alpha: 0.6, dash: [2.2, 1.8] },
  blocked: { ring: '#d92d20', alpha: 0.3, dash: [2.2, 1.8] },
  placed: { ring: '#ffd34d', alpha: 0.95, dash: [] },
};

/**
 * Draws the box's contents onto the canvas each frame. Things that are only for show, such as
 * a merged cat popping in or a cat turning upright, are tracked here and never touch the game.
 */
export class Renderer {
  #canvas;
  #ctx;
  #effects;
  #painter;
  #reducedMotion;
  #looks = new Map(); // cat id -> { since, angle, lastAngle, lastSpeed, landed }
  #lastTime = 0;
  #firstFrame = true;

  constructor(canvas, effects, { reducedMotion = false } = {}) {
    this.#canvas = canvas;
    this.#ctx = canvas.getContext('2d');
    this.#effects = effects;
    this.#painter = new PiecePainter(this.#ctx);
    this.#reducedMotion = reducedMotion;
  }

  /** Forgets what the cats looked like, for a new game or an undo. */
  reset() {
    this.#looks.clear();
    this.#firstFrame = true;
  }

  /**
   * @param ghost {{piece, x, y, fits, placed} | null} the cat or hairball being aimed or waiting for the tip
   * @param gaps {{x, y}[]} free spots to point out after a tap that found no room
   * @param target {{x, y} | null} a gap the tutorial is suggesting
   */
  draw(box, time, ghost = null, gaps = [], target = null) {
    const dt = Math.max(0, time - this.#lastTime);
    this.#lastTime = time;
    this.#prepareCanvas();
    for (const cat of box.cats) this.#shadow(cat);
    for (const cat of [...box.cats].sort((a, b) => a.y - b.y)) {
      const look = this.#lookOf(cat, time, dt);
      const seenFor = time - look.since;
      const popIn = cat.merged ? Math.min(1, 0.3 + seenFor * 6) : 1;
      const squash = this.#squashOf(look, time);
      const draw = () => this.#painter.draw(cat, {
        x: cat.x, y: cat.y, angle: look.angle,
        radius: cat.radius * popIn,
        mood: moodOf(cat, time, seenFor),
      });
      if (squash) this.#squashed(cat, box.direction, squash, draw);
      else draw();
    }
    this.#forgetMissing(box);
    this.#gaps(gaps);
    if (target && !ghost?.placed) this.#target(target, box.radiusOf(ghost?.piece.tier ?? 0), time);
    if (ghost) this.#ghost(ghost, box.radiusOf(ghost.piece.tier), time);
    this.#effects.draw(this.#ctx);
    this.#firstFrame = false;
  }

  /** Cats roll as they tumble, then turn upright: they always land on their feet. */
  #lookOf(cat, time, dt) {
    let look = this.#looks.get(cat.id);
    if (!look) {
      look = { since: this.#firstFrame ? -Infinity : time, angle: 0, lastAngle: cat.angle, lastSpeed: 0, landed: -Infinity };
      this.#looks.set(cat.id, look);
    }
    if (look.lastSpeed > SQUASH.landingSpeed && cat.speed < look.lastSpeed * 0.5) look.landed = time;
    look.lastSpeed = cat.speed;
    look.angle += cat.angle - look.lastAngle;
    look.lastAngle = cat.angle;
    if (cat.speed < 25 && !cat.isHairball) look.angle = Math.atan2(Math.sin(look.angle), Math.cos(look.angle)) * Math.exp(-dt * 9);
    return look;
  }

  /** How flattened a cat is right now, from 0 to SQUASH.amount: most just after landing, with one small bounce back. */
  #squashOf(look, time) {
    if (this.#reducedMotion) return 0;
    const progress = (time - look.landed) / SQUASH.time;
    if (progress < 0 || progress >= 1) return 0;
    return SQUASH.amount * (1 - progress) * Math.cos(progress * Math.PI * 1.5);
  }

  /** Draws a cat flattened against whichever side the box is tipped towards, and wider to match. */
  #squashed(cat, direction, squash, draw) {
    const ctx = this.#ctx;
    const gravity = DIRECTION_VECTORS[direction];
    const along = 1 - squash;
    const across = 1 + squash;
    // Scale about the point where the cat touches what it landed on, so it doesn't sink into it.
    const footX = cat.x + gravity.x * cat.radius;
    const footY = cat.y + gravity.y * cat.radius;
    ctx.save();
    ctx.translate(footX, footY);
    ctx.scale(gravity.x ? along : across, gravity.y ? along : across);
    ctx.translate(-footX, -footY);
    draw();
    ctx.restore();
  }

  #target({ x, y }, radius, time) {
    const ctx = this.#ctx;
    const pulse = this.#reducedMotion ? 0 : Math.sin(time * 5) * 1.2;
    ctx.save();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#ffd34d';
    ctx.fillStyle = '#ffd34d33';
    ctx.beginPath();
    ctx.arc(x, y, radius + pulse, 0, FULL_TURN);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  #forgetMissing(box) {
    if (this.#looks.size === box.cats.length) return;
    const ids = new Set(box.cats.map((cat) => cat.id));
    for (const id of this.#looks.keys()) if (!ids.has(id)) this.#looks.delete(id);
  }

  #ghost({ piece, x, y, fits, placed }, radius, time) {
    const ctx = this.#ctx;
    const style = placed ? GHOST.placed : fits ? GHOST.fits : GHOST.blocked;
    const pulse = this.#reducedMotion ? 0 : Math.sin(time * 6) * 0.5;

    ctx.save();
    ctx.globalAlpha = style.alpha;
    this.#painter.draw(piece, { x, y, radius, mood: placed ? Mood.STARTLED : Mood.AWAKE });
    ctx.globalAlpha = 1;
    // Every mark is drawn twice, dark then bright, so it shows on any cat and in greyscale.
    const ring = () => { ctx.beginPath(); ctx.arc(x, y, radius + 1.6 + (placed ? pulse : 0), 0, FULL_TURN); ctx.stroke(); };
    ctx.setLineDash(style.dash);
    ctx.lineWidth = 2;
    ctx.strokeStyle = OUTLINE;
    ring();
    ctx.lineWidth = 1;
    ctx.strokeStyle = style.ring;
    ring();
    if (!fits) {
      // A cross as well as the colour, so "no room" doesn't depend on telling red from white.
      const arm = radius * 0.55;
      const cross = () => {
        ctx.beginPath();
        ctx.moveTo(x - arm, y - arm);
        ctx.lineTo(x + arm, y + arm);
        ctx.moveTo(x + arm, y - arm);
        ctx.lineTo(x - arm, y + arm);
        ctx.stroke();
      };
      ctx.setLineDash([]);
      ctx.lineCap = 'round';
      ctx.lineWidth = 3.6;
      ctx.strokeStyle = '#ffffff';
      cross();
      ctx.lineWidth = 2;
      ctx.strokeStyle = style.ring;
      cross();
    }
    ctx.restore();
  }

  #gaps(gaps) {
    const ctx = this.#ctx;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#33201a';
    ctx.lineWidth = 0.4;
    for (const { x, y } of gaps) {
      ctx.beginPath();
      ctx.arc(x, y, 1, 0, FULL_TURN);
      ctx.fill();
      ctx.stroke();
    }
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
    this.#ctx.arc(x + 1.2, y + 1.6, radius, 0, FULL_TURN);
    this.#ctx.fill();
  }
}

function moodOf(cat, time, seenFor) {
  if (cat.speed > 60) return Mood.STARTLED;
  if (cat.merged && seenFor < 0.7) return Mood.HAPPY;
  return (time + cat.id * 1.7) % 7 < 3.6 ? Mood.SLEEPY : Mood.AWAKE; // each cat naps on its own schedule
}
