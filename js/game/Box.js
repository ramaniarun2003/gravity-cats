import { BOX_SIZE, CAT_RADII, PHYSICS, SPAWN_CHANCES, TOP_TIER } from '../config.js';
import { Direction, DIRECTION_VECTORS } from '../core/Direction.js';
import { Cat } from './Cat.js';

const RANDOM_TRIES = 250;
const SPAWN_SQUEEZE = 0.4;

/** The cardboard box: holds the cats, runs the physics and finds matches. Knows nothing about score. */
export class Box {
  constructor({ cats = [], direction = Direction.DOWN, nextId = 1 } = {}) {
    this.cats = cats.map((cat) => new Cat(cat));
    this.direction = direction;
    this.nextId = nextId;
  }

  addCat(details) {
    const cat = new Cat({ id: this.nextId++, ...details });
    this.cats.push(cat);
    return cat;
  }

  /** Drops a new cat into a free gap. Returns null when nothing fits. */
  spawn(random = Math.random) {
    for (let tier = pickTier(random()); tier >= 0; tier--) {
      const gap = this.#findGap(CAT_RADII[tier], random);
      if (gap) return this.addCat({ tier, ...gap });
    }
    return null;
  }

  /**
   * Advances one time step.
   * @returns {{topSpeed: number, merges: {tier: number, x: number, y: number}[]}} merges list the tier that was matched
   */
  step() {
    const gravity = DIRECTION_VECTORS[this.direction];
    const matched = new Set();
    const merges = [];

    for (const cat of this.cats) cat.move(gravity);
    for (let pass = 0; pass < PHYSICS.solverPasses; pass++) {
      this.#resolveContacts(matched, merges);
      for (const cat of this.cats) cat.keepInside();
    }

    let topSpeed = 0;
    for (const cat of this.cats) topSpeed = Math.max(topSpeed, cat.updateVelocity(gravity));

    if (merges.length) this.#replaceMatched(matched, merges);
    return { topSpeed, merges: merges.map(({ tier, x, y }) => ({ tier, x, y })) };
  }

  toJSON() {
    return { cats: this.cats.map((cat) => cat.toJSON()), direction: this.direction, nextId: this.nextId };
  }

  #findGap(radius, random) {
    const room = BOX_SIZE - 2 * radius;
    for (let i = 0; i < RANDOM_TRIES; i++) {
      const x = radius + random() * room;
      const y = radius + random() * room;
      if (this.#fits(x, y, radius)) return { x, y };
    }
    // Luck ran out, so check the whole box before giving up.
    for (let x = radius; x <= BOX_SIZE - radius; x++) {
      for (let y = radius; y <= BOX_SIZE - radius; y++) {
        if (this.#fits(x, y, radius)) return { x, y };
      }
    }
    return null;
  }

  #fits(x, y, radius) {
    return this.cats.every((cat) => Math.hypot(cat.x - x, cat.y - y) > cat.fullRadius + radius - SPAWN_SQUEEZE);
  }

  #resolveContacts(matched, merges) {
    const { cats } = this;
    for (let i = 0; i < cats.length; i++) {
      for (let j = i + 1; j < cats.length; j++) {
        const a = cats[i];
        const b = cats[j];
        if (matched.has(a) || matched.has(b)) continue;
        const distance = Math.hypot(b.x - a.x, b.y - a.y);
        const touching = a.radius + b.radius;
        if (a.tier === b.tier && distance < touching + PHYSICS.mergeReach) {
          matched.add(a).add(b);
          merges.push({
            tier: a.tier,
            x: (a.x + b.x) / 2,
            y: (a.y + b.y) / 2,
            vx: (a.vx + b.vx) / 2,
            vy: (a.vy + b.vy) / 2,
            radius: a.radius,
          });
        } else if (distance < touching) {
          pushApart(a, b, distance, touching);
        }
      }
    }
  }

  #replaceMatched(matched, merges) {
    this.cats = this.cats.filter((cat) => !matched.has(cat));
    for (const merge of merges) {
      if (merge.tier === TOP_TIER) continue; // two of the biggest cats vanish and free the space
      this.addCat({ ...merge, tier: merge.tier + 1, merged: true });
    }
  }
}

function pickTier(roll) {
  let total = 0;
  for (let tier = 0; tier < SPAWN_CHANCES.length; tier++) {
    total += SPAWN_CHANCES[tier];
    if (roll < total) return tier;
  }
  return SPAWN_CHANCES.length - 1;
}

/** Separates two overlapping cats; the heavier one moves less. */
function pushApart(a, b, distance, touching) {
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  if (distance < 1e-6) {
    dx = distance = 0.01;
    dy = 0;
  }
  const weightA = 1 / a.radius ** 2;
  const weightB = 1 / b.radius ** 2;
  const push = (touching - distance) / distance / (weightA + weightB);
  a.x -= dx * push * weightA;
  a.y -= dy * push * weightA;
  b.x += dx * push * weightB;
  b.y += dy * push * weightB;
}
