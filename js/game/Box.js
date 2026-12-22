import { BOX_SIZE, PHYSICS, PLACEMENT, TOP_TIER } from '../config.js';
import { Direction, DIRECTION_VECTORS } from '../core/Direction.js';
import { Cat } from './Cat.js';

const COARSE_STRIDE = 4; // grid points skipped on the quick first look for room
const HINT_STRIDES = [16, 8, 4, 1]; // gap hints start sparse and get finer as the box fills
const HINT_ENOUGH = 6;
const HINT_LIMIT = 150;

/**
 * The cardboard box: holds the cats, runs the physics and finds matches. Knows nothing about score.
 * Only + - * / and Math.sqrt are used in the physics, so every device gets the same result.
 */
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

  /** Whether a cat of this radius can be placed with its centre here. */
  fits(x, y, radius) {
    const { squeeze } = PLACEMENT;
    for (const cat of this.cats) {
      const dx = cat.x - x;
      const dy = cat.y - y;
      const reach = cat.fullRadius + radius - squeeze;
      if (dx * dx + dy * dy <= reach * reach) return false;
    }
    return true;
  }

  /**
   * The free spot on the placement grid closest to a point, or null when none is within reach.
   * @returns {{x: number, y: number} | null}
   */
  nearestFit(x, y, radius, reach = PLACEMENT.snapReach) {
    const startX = snap(x, radius);
    const startY = snap(y, radius);
    for (const offset of offsetsWithin(reach)) {
      const spotX = snap(startX + offset.x, radius);
      const spotY = snap(startY + offset.y, radius);
      if (this.fits(spotX, spotY, radius)) return { x: spotX, y: spotY };
    }
    return null;
  }

  /** Whether a cat of this radius fits anywhere on the placement grid. */
  hasRoom(radius) {
    // Most boxes have an obvious gap, so look on a coarse grid before checking every spot.
    return this.#scan(radius, COARSE_STRIDE, 1).length > 0 || this.#scan(radius, 1, 1).length > 0;
  }

  /** An even lattice of places a cat of this radius fits, to show a player who can't find one. */
  freeSpots(radius) {
    for (const stride of HINT_STRIDES) {
      const spots = this.#scan(radius, stride, HINT_LIMIT);
      if (spots.length >= HINT_ENOUGH || stride === 1) return spots;
    }
    return [];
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

  /** Brings every cat to rest, ready to be frozen until the next tip. */
  settle() {
    for (const cat of this.cats) cat.stop();
  }

  toJSON() {
    return { cats: this.cats.map((cat) => cat.toJSON()), direction: this.direction, nextId: this.nextId };
  }

  #scan(radius, stride, limit) {
    const { grid } = PLACEMENT;
    const first = Math.ceil(radius / grid);
    const last = Math.floor((BOX_SIZE - radius) / grid);
    const spots = [];
    for (let i = first; i <= last; i += stride) {
      for (let j = first; j <= last; j += stride) {
        if (!this.fits(i * grid, j * grid, radius)) continue;
        spots.push({ x: i * grid, y: j * grid });
        if (spots.length === limit) return spots;
      }
    }
    return spots;
  }

  #resolveContacts(matched, merges) {
    const { cats } = this;
    for (let i = 0; i < cats.length; i++) {
      for (let j = i + 1; j < cats.length; j++) {
        const a = cats[i];
        const b = cats[j];
        if (matched.has(a) || matched.has(b)) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const touching = a.radius + b.radius;
        const reach = touching + PHYSICS.mergeReach;
        const distanceSquared = dx * dx + dy * dy;
        if (distanceSquared >= reach * reach) continue;
        const distance = Math.sqrt(distanceSquared);
        if (a.tier === b.tier && distance < reach) {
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

/** Moves a coordinate onto the nearest placement grid point that keeps the cat inside the walls. */
function snap(value, radius) {
  const { grid } = PLACEMENT;
  const first = Math.ceil(radius / grid);
  const last = Math.floor((BOX_SIZE - radius) / grid);
  return Math.min(last, Math.max(first, Math.round(value / grid))) * grid;
}

const offsetCache = new Map();

/** Grid offsets inside a circle, nearest first. */
function offsetsWithin(reach) {
  if (!offsetCache.has(reach)) {
    const { grid } = PLACEMENT;
    const steps = Math.floor(reach / grid);
    const offsets = [];
    for (let i = -steps; i <= steps; i++) {
      for (let j = -steps; j <= steps; j++) {
        const distanceSquared = (i * i + j * j) * grid * grid;
        if (distanceSquared <= reach * reach) offsets.push({ x: i * grid, y: j * grid, distanceSquared });
      }
    }
    offsetCache.set(reach, offsets.sort((a, b) => a.distanceSquared - b.distanceSquared));
  }
  return offsetCache.get(reach);
}

/** Separates two overlapping cats; the heavier one moves less. */
function pushApart(a, b, distance, touching) {
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  if (distance < 1e-6) {
    dx = distance = 0.01;
    dy = 0;
  }
  const weightA = 1 / (a.radius * a.radius);
  const weightB = 1 / (b.radius * b.radius);
  const push = (touching - distance) / distance / (weightA + weightB);
  a.x -= dx * push * weightA;
  a.y -= dy * push * weightA;
  b.x += dx * push * weightB;
  b.y += dy * push * weightB;
}
