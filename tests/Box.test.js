import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOX_SIZE, HAIRBALL, PLACEMENT, TOP_TIER } from '../js/config.js';
import { catRadii, difficulty } from '../js/config/difficulties.js';
import { Direction } from '../js/core/Direction.js';
import { Box } from '../js/game/Box.js';

const CAT_RADII = catRadii(difficulty('beginner'));
const HAIRBALLS = difficulty('hard').hairballs;
const newBox = (options) => new Box({ radii: CAT_RADII, hairballs: HAIRBALLS, ...options });
const run = (box, steps) => Array.from({ length: steps }, () => box.step()).flatMap((result) => result.merges);

test('a cat falls to the side the box is tipped towards', () => {
  const box = newBox({ direction: Direction.RIGHT });
  const cat = box.addCat({ tier: 0, x: 50, y: 50 });
  run(box, 240);
  assert.ok(Math.abs(cat.x - (BOX_SIZE - CAT_RADII[0])) < 0.01);
});

test('matching cats merge into one of the next tier', () => {
  const box = newBox();
  box.addCat({ tier: 2, x: 45, y: 80 });
  box.addCat({ tier: 2, x: 55, y: 80 });
  assert.equal(run(box, 5).length, 1);
  assert.deepEqual(box.cats.map((cat) => cat.tier), [3]);
});

test('different cats push apart instead of merging', () => {
  const box = newBox();
  const a = box.addCat({ tier: 0, x: 48, y: 90 });
  const b = box.addCat({ tier: 1, x: 52, y: 90 });
  assert.equal(run(box, 240).length, 0);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.radius + b.radius - 0.1);
});

test('two of the biggest cats vanish', () => {
  const box = newBox();
  box.addCat({ tier: TOP_TIER, x: 35, y: 60 });
  box.addCat({ tier: TOP_TIER, x: 65, y: 60 });
  assert.equal(run(box, 3).length, 1);
  assert.equal(box.cats.length, 0);
});

test('a cat fits in a gap but not on top of another cat', () => {
  const box = newBox();
  box.addCat({ tier: 3, x: 50, y: 50 });
  assert.equal(box.fits(50, 50, CAT_RADII[0]), false);
  assert.equal(box.fits(20, 20, CAT_RADII[0]), true);
});

test('a tap on a cat is moved to the nearest gap on the grid', () => {
  const box = newBox();
  const cat = box.addCat({ tier: 0, x: 50, y: 50 });
  const spot = box.nearestFit(50, 41, CAT_RADII[0]);
  assert.ok(box.fits(spot.x, spot.y, CAT_RADII[0]));
  assert.ok(Math.hypot(spot.x - 50, spot.y - 41) <= PLACEMENT.snapReach);
  assert.equal(spot.x % PLACEMENT.grid, 0);
  assert.deepEqual(box.nearestFit(spot.x, spot.y, CAT_RADII[0]), spot, 'a spot that fits is left alone');
  assert.equal(box.nearestFit(cat.x, cat.y, CAT_RADII[0], 2), null);
});

test('placement keeps cats inside the walls', () => {
  const spot = newBox().nearestFit(-20, 500, CAT_RADII[4]);
  assert.deepEqual(spot, { x: 13, y: 87 }); // a Patches is 12.86 wide, and the grid is 0.5
});

test('the box runs out of room', () => {
  const box = newBox();
  const radius = CAT_RADII[2];
  let count = 0;
  while (box.hasRoom(radius)) {
    assert.ok(++count < 200);
    for (let y = radius; ; y += PLACEMENT.grid) {
      const spot = box.nearestFit(50, y, radius, 60);
      if (spot) { box.addCat({ tier: 2, ...spot }); break; }
    }
  }
  assert.ok(count > 20);
  assert.equal(box.nearestFit(50, 50, radius, 200), null);
});

test('free spots are spread across the box and all fit', () => {
  const box = newBox();
  box.addCat({ tier: 5, x: 50, y: 50 });
  const spots = box.freeSpots(CAT_RADII[0]);
  assert.ok(spots.length > 20 && spots.length <= 150);
  assert.ok(spots.every(({ x, y }) => box.fits(x, y, CAT_RADII[0])));
  assert.ok(spots.some(({ x }) => x < 30) && spots.some(({ x }) => x > 70));
});

test('hairballs never merge, with cats or with each other', () => {
  const box = newBox();
  box.addCat({ tier: HAIRBALL, x: 44, y: 93 });
  box.addCat({ tier: HAIRBALL, x: 56, y: 93 });
  box.addCat({ tier: 0, x: 50, y: 70 });
  assert.equal(run(box, 240).length, 0);
  assert.equal(box.cats.length, 3);
});

test('a merge touching a hairball clears it, and leaves distant hairballs alone', () => {
  const box = newBox();
  box.addCat({ tier: 1, x: 40, y: 92 });
  box.addCat({ tier: 1, x: 54, y: 92 });
  box.addCat({ tier: HAIRBALL, x: 67.5, y: 93 }); // resting against the right-hand Biscuit
  box.addCat({ tier: HAIRBALL, x: 10, y: 93 });
  const results = Array.from({ length: 10 }, () => box.step());
  assert.equal(results.flatMap((result) => result.merges).length, 1);
  assert.equal(results.flatMap((result) => result.cleared).length, 1);
  assert.deepEqual(box.cats.map((cat) => cat.tier).sort(), [HAIRBALL, 2]);
  assert.ok(box.cats.find((cat) => cat.isHairball).x < 20);
});

test('a grumpy cat counts down and then becomes a hairball', () => {
  const box = newBox();
  box.addCat({ tier: 2, x: 50, y: 50, grumpy: 2 });
  assert.deepEqual(box.countDownGrumpy(), []);
  assert.equal(box.cats[0].grumpy, 1);
  assert.deepEqual(box.countDownGrumpy(), [{ x: 50, y: 50 }]);
  assert.equal(box.cats[0].isHairball, true);
  assert.equal(box.cats[0].fullRadius, HAIRBALLS.radius);
});

test('merging a grumpy cat in time cures it', () => {
  const box = newBox();
  box.addCat({ tier: 1, x: 44, y: 92, grumpy: 3 });
  box.addCat({ tier: 1, x: 56, y: 92 });
  run(box, 5);
  assert.deepEqual(box.cats.map((cat) => [cat.tier, cat.grumpy]), [[2, 0]]);
});

test('a saved box keeps grumpy countdowns', () => {
  const box = newBox();
  box.addCat({ tier: 0, x: 30, y: 30, grumpy: 5 });
  const copy = newBox(JSON.parse(JSON.stringify(box)));
  assert.equal(copy.cats[0].grumpy, 5);
});
