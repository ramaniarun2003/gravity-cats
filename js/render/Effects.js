import { BOX_SIZE, TOP_TIER } from '../config.js';
import { OUTLINE } from './coats.js';

const PUFFS = 8;
const PUFF_SPEED = 34;
const LABEL_SIZE = 6;
const BANNER_SIZE = 9;
const BANNER_LIFE = 1.1;

/** Short-lived puffs and score pop-ups that appear when cats merge. */
export class Effects {
  #puffs = [];
  #labels = [];
  #banner = null; // the running combo, shown across the top of the box

  constructor({ reducedMotion = false } = {}) {
    this.puffCount = reducedMotion ? 0 : PUFFS;
  }

  celebrate({ tier, x, y, points, combo, multiplier }) {
    for (let i = 0; i < this.puffCount; i++) {
      const angle = (i / this.puffCount) * 2 * Math.PI + x;
      this.#puffs.push({
        x, y,
        vx: Math.cos(angle) * PUFF_SPEED,
        vy: Math.sin(angle) * PUFF_SPEED,
        life: 0.5,
        size: 1.1 + (i % 3) * 0.5,
      });
    }
    const prefix = tier === TOP_TIER ? 'Supernova! ' : '';
    const suffix = multiplier > 1 ? ` x${multiplier}` : '';
    const size = LABEL_SIZE + Math.min(multiplier - 1, 4);
    this.#labels.push({ x, y, vx: 0, vy: -14, life: 0.8 + multiplier * 0.05, size, text: `${prefix}+${points}${suffix}` });
    if (combo > 1) this.#banner = { text: `Combo x${multiplier}`, life: BANNER_LIFE, size: BANNER_SIZE + Math.min(multiplier, 6) };
  }

  clear() {
    this.#puffs = [];
    this.#labels = [];
    this.#banner = null;
  }

  update(dt) {
    this.#puffs = age(this.#puffs, dt);
    this.#labels = age(this.#labels, dt);
    if (this.#banner && (this.#banner.life -= dt) <= 0) this.#banner = null;
  }

  draw(ctx) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    for (const puff of this.#puffs) {
      ctx.globalAlpha = fade(puff);
      ctx.beginPath();
      ctx.arc(puff.x, puff.y, puff.size, 0, 2 * Math.PI);
      ctx.fill();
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
      const { text, life, size } = this.#banner;
      const pop = this.puffCount ? 1 + Math.max(0, life - (BANNER_LIFE - 0.12)) * 3 : 1; // a quick swell as it appears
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
