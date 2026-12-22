import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOX_SIZE, CAT_RADII, TOP_TIER } from '../js/config.js';
import { Direction } from '../js/core/Direction.js';
import { Box } from '../js/game/Box.js';
import { seededRandom } from '../tools/random.js';

const run = (box, steps) => Array.from({ length: steps }, () => box.step()).flatMap((result) => result.merges);

test('a cat falls to the side the box is tipped towards', () => {
  const box = new Box({ direction: Direction.RIGHT });
  const cat = box.addCat({ tier: 0, x: 50, y: 50 });
  run(box, 240);
  assert.ok(Math.abs(cat.x - (BOX_SIZE - CAT_RADII[0])) < 0.01);
});

test('matching cats merge into one of the next tier', () => {
  const box = new Box();
  box.addCat({ tier: 2, x: 45, y: 80 });
  box.addCat({ tier: 2, x: 55, y: 80 });
  assert.equal(run(box, 5).length, 1);
  assert.deepEqual(box.cats.map((cat) => cat.tier), [3]);
});

test('different cats push apart instead of merging', () => {
  const box = new Box();
  const a = box.addCat({ tier: 0, x: 48, y: 90 });
  const b = box.addCat({ tier: 1, x: 52, y: 90 });
  assert.equal(run(box, 240).length, 0);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.radius + b.radius - 0.1);
});

test('two of the biggest cats vanish', () => {
  const box = new Box();
  box.addCat({ tier: TOP_TIER, x: 35, y: 60 });
  box.addCat({ tier: TOP_TIER, x: 65, y: 60 });
  assert.equal(run(box, 3).length, 1);
  assert.equal(box.cats.length, 0);
});

test('spawn returns null once the box is full', () => {
  const box = new Box();
  const random = seededRandom(1);
  let count = 0;
  while (box.spawn(random)) assert.ok(++count < 200);
  assert.ok(count > 20);
});
