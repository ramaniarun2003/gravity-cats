import { BOX_SIZE, TOP_TIER } from '../config.js';
import { OUTLINE } from './coats.js';

const PUFFS = 8;
const PUFF_SPEED = 34;

/** Short-lived puffs and score pop-ups that appear when cats merge. */
export class Effects {
  #puffs = [];
  #labels = [];

  constructor({ reducedMotion = false } = {}) {
    this.puffCount = reducedMotion ? 0 : PUFFS;
  }

  celebrate({ tier, x, y, points, combo }) {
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
    const suffix = combo > 2 ? ` x${combo}` : '';
    this.#labels.push({ x, y, vx: 0, vy: -14, life: 0.8, text: `${prefix}+${points}${suffix}` });
  }

  clear() {
    this.#puffs = [];
    this.#labels = [];
  }

  update(dt) {
    this.#puffs = age(this.#puffs, dt);
    this.#labels = age(this.#labels, dt);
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
    ctx.font = '6px "Titan One", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = OUTLINE;
    ctx.fillStyle = '#ffd34d';
    for (const label of this.#labels) {
      const x = Math.min(BOX_SIZE - 16, Math.max(16, label.x)); // keep the text inside the box
      const y = Math.max(9, label.y);
      ctx.globalAlpha = fade(label);
      ctx.strokeText(label.text, x, y);
      ctx.fillText(label.text, x, y);
    }
    ctx.restore();
  }
}

function age(items, dt) {
  for (const item of items) {
    item.life -= dt;
    item.x += item.vx * dt;
    item.y += item.vy * dt;
  }
  return items.filter((item) => item.life > 0);
}

const fade = ({ life }) => Math.min(1, life * 3);
