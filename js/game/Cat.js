import { BOX_SIZE, HAIRBALL, PHYSICS, TIME_STEP } from '../config.js';

/**
 * One round thing in the box: a cat, or a hairball (tier HAIRBALL). Holds its position, speed and roll.
 * Only + - * / and Math.sqrt are used here, because those give identical results everywhere.
 */
export class Cat {
  /**
   * @param fullRadius the size it grows to, which depends on the level, so the box supplies it
   * @param grumpy turns left before a grumpy cat becomes a hairball; 0 for everyone else
   */
  constructor({ id, tier, x, y, vx = 0, vy = 0, fullRadius, radius = fullRadius, angle = 0, age = 0, merged = false, grumpy = 0 }) {
    Object.assign(this, { id, tier, x, y, vx, vy, fullRadius, radius, angle, age, merged, grumpy });
    this.previousX = x;
    this.previousY = y;
  }

  get isHairball() {
    return this.tier === HAIRBALL;
  }

  get speed() {
    return Math.sqrt(this.vx * this.vx + this.vy * this.vy);
  }

  move(gravity) {
    this.vx += gravity.x * PHYSICS.gravity * TIME_STEP;
    this.vy += gravity.y * PHYSICS.gravity * TIME_STEP;
    this.previousX = this.x;
    this.previousY = this.y;
    this.x += this.vx * TIME_STEP;
    this.y += this.vy * TIME_STEP;
    this.radius += (this.fullRadius - this.radius) * PHYSICS.growRate;
    this.age += TIME_STEP;
  }

  keepInside() {
    this.x = Math.min(BOX_SIZE - this.radius, Math.max(this.radius, this.x));
    this.y = Math.min(BOX_SIZE - this.radius, Math.max(this.radius, this.y));
  }

  /** Works out speed from where the cat really ended up. Returns it before the speed cap. */
  updateVelocity(gravity) {
    this.vx = ((this.x - this.previousX) / TIME_STEP) * PHYSICS.damping;
    this.vy = ((this.y - this.previousY) / TIME_STEP) * PHYSICS.damping;
    const speed = this.speed;
    if (speed > PHYSICS.maxSpeed) {
      this.vx *= PHYSICS.maxSpeed / speed;
      this.vy *= PHYSICS.maxSpeed / speed;
    }
    this.angle += ((this.vx * gravity.y - this.vy * gravity.x) * TIME_STEP) / this.radius;
    return speed;
  }

  stop() {
    this.vx = this.vy = 0;
  }

  toJSON() {
    const { id, tier, x, y, vx, vy, radius, angle, age, merged, grumpy } = this;
    return { id, tier, x, y, vx, vy, radius, angle, age, merged, ...(grumpy && { grumpy }) };
  }
}
