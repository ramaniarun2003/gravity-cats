import { BOX_SIZE, TOP_TIER } from '../config.js';
import { OUTLINE } from './coats.js';

const PUFFS = 8;
const PUFF_SPEED = 34;
const MOST_PUFFS = 28;
const RING_LIFE = 0.4;
const LABEL_SIZE = 6;
const BANNER_SIZE = 9;
const BANNER_LIFE = 1.1;

/** Short-lived puffs, score pop-ups and banners. */
export class Effects {
  #puffs = [];
  #labels = [];
  #rings = []; // expanding circles around combo merges
  #banner = null; // the running combo or a short announcement, shown across the top of the box

  constructor({ reducedMotion = false } = {}) {
    this.puffCount = reducedMotion ? 0 : PUFFS;
  }

  /** A merge: puffs, a ring and the points. All of it grows with the combo. */
  celebrate({ tier, x, y, points, combo, multiplier }) {
    const count = this.puffCount ? Math.min(this.puffCount + 4 * (multiplier - 1), MOST_PUFFS) : 0;
    const speed = PUFF_SPEED * (1 + 0.18 * (multiplier - 1));
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * 2 * Math.PI + x;
      this.#puffs.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.5 + 0.04 * multiplier,
        size: 1.1 + (i % 3) * 0.5 + 0.15 * multiplier,
        colour: multiplier > 1 && i % 2 ? '#ffd34d' : '#ffffff',
      });
    }
    if (count && multiplier > 1) this.#rings.push({ x, y, vx: 0, vy: 0, life: RING_LIFE, reach: 10 + 4 * multiplier });
    const prefix = tier === TOP_TIER ? 'Supernova! ' : '';
    const suffix = multiplier > 1 ? ` x${multiplier}` : '';
    const size = LABEL_SIZE + Math.min(multiplier - 1, 4);
    this.#labels.push({ x, y, vx: 0, vy: -14, life: 0.8 + multiplier * 0.05, size, text: `${prefix}+${points}${suffix}` });
    if (combo > 1) this.announce(`Combo x${multiplier}`, BANNER_SIZE + Math.min(multiplier, 6));
  }

  /** A hairball swept away, or a grumpy cat turning into one: a grey puff and, if it scored, the points. */
  puff({ x, y, points = 0 }) {
    for (let i = 0; i < this.puffCount; i++) {
      const angle = (i / this.puffCount) * 2 * Math.PI;
      this.#puffs.push({ x, y, vx: Math.cos(angle) * PUFF_SPEED * 0.6, vy: Math.sin(angle) * PUFF_SPEED * 0.6, life: 0.45, size: 1.6, colour: '#c4b39a' });
    }
    if (points) this.#labels.push({ x, y, vx: 0, vy: -14, life: 0.8, size: LABEL_SIZE, text: `+${points}` });
  }

  /** Shows a short message across the top of the box. */
  announce(text, size = BANNER_SIZE, life = BANNER_LIFE) {
    this.#banner = { text, life, size, popUntil: life - 0.12 };
  }

  clear() {
    this.#puffs = [];
    this.#labels = [];
    this.#rings = [];
    this.#banner = null;
  }

  update(dt) {
    this.#puffs = age(this.#puffs, dt);
    this.#labels = age(this.#labels, dt);
    this.#rings = age(this.#rings, dt);
    if (this.#banner && (this.#banner.life -= dt) <= 0) this.#banner = null;
  }

  draw(ctx) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    for (const puff of this.#puffs) {
      ctx.globalAlpha = fade(puff);
      ctx.fillStyle = puff.colour ?? '#ffffff';
      ctx.beginPath();
      ctx.arc(puff.x, puff.y, puff.size, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.strokeStyle = '#ffd34d';
    for (const ring of this.#rings) {
      const progress = 1 - ring.life / RING_LIFE;
      ctx.globalAlpha = 1 - progress;
      ctx.lineWidth = 1.6 * (1 - progress) + 0.3;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.reach * progress, 0, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = OUTLINE;
    ctx.fillStyle = '#ffd34d';
    for (const label of this.#labels) {
      const x = Math.min(BOX_SIZE - 16, Math.max(16, label.x)); // keep the text inside the box
      const y = Math.max(9, label.y);
      ctx.globalAlpha = fade(label);
      ctx.font = font(label.size);
      ctx.strokeText(label.text, x, y);
      ctx.fillText(label.text, x, y);
    }
    if (this.#banner) {
      const { text, life, size, popUntil } = this.#banner;
      const pop = this.puffCount ? 1 + Math.max(0, life - popUntil) * 3 : 1; // a quick swell as it appears
      ctx.globalAlpha = Math.min(1, life * 3);
      ctx.font = font(size * pop);
      ctx.lineWidth = 2.2;
      ctx.strokeText(text, BOX_SIZE / 2, 16);
      ctx.fillText(text, BOX_SIZE / 2, 16);
    }
    ctx.restore();
  }
}

const font = (size) => `${size}px "Titan One", sans-serif`;

function age(items, dt) {
  for (const item of items) {
    item.life -= dt;
    item.x += item.vx * dt;
    item.y += item.vy * dt;
  }
  return items.filter((item) => item.life > 0);
}

const fade = ({ life }) => Math.min(1, life * 3);
