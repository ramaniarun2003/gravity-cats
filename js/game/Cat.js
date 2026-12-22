import { BOX_SIZE, CAT_RADII, PHYSICS, TIME_STEP } from '../config.js';

/** One round cat: its tier, position, speed and roll. */
export class Cat {
  constructor({ id, tier, x, y, vx = 0, vy = 0, radius = CAT_RADII[tier], angle = 0, age = 0, merged = false }) {
    Object.assign(this, { id, tier, x, y, vx, vy, radius, angle, age, merged });
    this.previousX = x;
    this.previousY = y;
  }

  get fullRadius() {
    return CAT_RADII[this.tier];
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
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

  /** Cats always land on their feet. */
  rightItself(dt) {
    if (this.speed >= 25) return;
    this.angle = Math.atan2(Math.sin(this.angle), Math.cos(this.angle)) * Math.exp(-dt * 9);
  }

  toJSON() {
    const { id, tier, x, y, vx, vy, radius, angle, age, merged } = this;
    return { id, tier, x, y, vx, vy, radius, angle, age, merged };
  }
}
