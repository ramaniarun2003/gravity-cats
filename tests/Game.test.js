import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAT_RADII, COMBO_CAP, mergePoints, PREVIEW_COUNT, START_UNDOS } from '../js/config.js';
import { Direction } from '../js/core/Direction.js';
import { seededRandom } from '../js/core/Random.js';
import { Game } from '../js/game/Game.js';

const newGame = () => new Game({ seed: 7 });
const state = (game) => JSON.stringify(game);

function playRandomMove(game, random) {
  let spot = null;
  while (!spot) spot = game.findSpot(random() * 100, random() * 100);
  game.play([spot.x, spot.y, Math.floor(random() * 4)]);
  return !game.isOver;
}

test('the box cannot be tipped before the next cat is placed', () => {
  const game = newGame();
  const blocked = [];
  game.on('blocked', (reason) => blocked.push(reason));
  game.tip(Direction.LEFT);
  assert.deepEqual(blocked, ['place-first']);
  assert.equal(game.isTumbling, false);
});

test('the player sees the next cats and places the first of them', () => {
  const game = newGame();
  assert.equal(game.queue.length, PREVIEW_COUNT);
  const [first, second] = game.queue;
  const before = game.box.cats.length;
  assert.ok(game.place(50, 12));
  assert.equal(game.box.cats.length, before, 'the cat is not in the box until the tip');
  game.tip(Direction.DOWN);
  assert.equal(game.box.cats.at(-1).tier, first);
  assert.equal(game.nextTier, second);
  assert.equal(game.queue.length, PREVIEW_COUNT);
});

test('a cat cannot be placed on top of another', () => {
  const game = newGame();
  game.load({
    ...JSON.parse(state(game)),
    box: { direction: Direction.DOWN, nextId: 2, cats: [{ id: 1, tier: 6, x: 50, y: 50 }] },
  });
  const blocked = [];
  game.on('blocked', (reason) => blocked.push(reason));
  assert.equal(game.place(50, 50), false);
  assert.deepEqual(blocked, ['no-room']);
  assert.equal(game.placement, null);
  assert.equal(game.place(50, 28), true, 'a tap near the edge of a cat slides into the gap beside it');
  assert.ok(game.box.fits(game.placement.x, game.placement.y, CAT_RADII[game.nextTier]));
});

test('a placed cat can be moved until the box is tipped', () => {
  const game = newGame();
  game.place(20, 12);
  game.place(80, 12);
  game.tip(Direction.DOWN);
  assert.equal(game.box.cats.at(-1).x, 80);
  assert.equal(game.moves.length, 1);
});

test('nothing moves between turns', () => {
  const game = newGame();
  game.play([50, 12, Direction.LEFT]);
  const before = state(game);
  for (let i = 0; i < 600; i++) game.update(1 / 60);
  assert.equal(state(game), before);
  assert.ok(game.box.cats.every((cat) => cat.vx === 0 && cat.vy === 0));
});

test('several merges in one tip multiply the score', () => {
  const game = newGame();
  const merges = [];
  game.on('merge', (merge) => merges.push(merge));
  // Sliding left: Bean + Bean makes a Biscuit, which meets a Biscuit, which makes a Ginger, which meets a Ginger.
  game.load({
    ...JSON.parse(state(game)),
    box: {
      direction: Direction.DOWN,
      nextId: 4,
      cats: [
        { id: 1, tier: 0, x: 10, y: 93 },
        { id: 2, tier: 1, x: 40, y: 92 },
        { id: 3, tier: 2, x: 62, y: 90 },
      ],
    },
    queue: [0, 0],
  });
  game.play([24, 93.5, Direction.LEFT]);
  assert.deepEqual(merges.map((merge) => merge.tier), [0, 1, 2]);
  assert.deepEqual(merges.map((merge) => merge.multiplier), [1, 2, 3]);
  assert.equal(game.score, mergePoints(0) + 2 * mergePoints(1) + 3 * mergePoints(2));
  assert.equal(game.bestCombo, 3);
  assert.ok(COMBO_CAP >= 3);
});

test('undo restores the board, score and coming cats', () => {
  const game = newGame();
  const before = JSON.stringify([game.box, game.score, game.queue]);
  game.play([50, 12, Direction.LEFT]);
  game.undo();
  assert.equal(JSON.stringify([game.box, game.score, game.queue]), before);
  assert.equal(game.undosLeft, START_UNDOS - 1);
  assert.equal(game.canUndo, false);
});

test('undo cannot reroll the cats', () => {
  const game = newGame();
  const played = () => { for (let i = 0; i < 3; i++) game.play([50, 12, i]); return [...game.queue]; };
  const first = played();
  for (let i = 0; i < 3; i++) game.undo();
  assert.deepEqual(played(), first);
});

test('a saved game loads back the same', () => {
  const game = newGame();
  game.play([50, 12, Direction.LEFT]);
  const saved = JSON.parse(state(game));
  const copy = new Game({ seed: 99 });
  copy.load(saved);
  assert.deepEqual(JSON.parse(state(copy)), saved);
  copy.play([30, 30, Direction.UP]);
  game.play([30, 30, Direction.UP]);
  assert.equal(state(copy), state(game));
});

test('a save from before placement still loads and can be played', () => {
  const old = {
    box: {
      cats: [
        { id: 1, tier: 0, x: 16, y: 93.8, vx: 0.4, vy: 2, radius: 6.2, angle: 0.3, age: 4, merged: false },
        { id: 2, tier: 3, x: 60, y: 89.2864, vx: 0, vy: 1, radius: 10.7136, angle: 0, age: 2, merged: true },
      ],
      direction: 0,
      nextId: 3,
    },
    score: 480,
    highestTier: 3,
    history: [{ box: { cats: [{ id: 1, tier: 0, x: 16, y: 40 }], direction: 0, nextId: 2 }, score: 100, highestTier: 0 }],
    undosLeft: 2,
    isOver: false,
    isTumbling: false,
  };
  const game = newGame();
  game.load(structuredClone(old));
  assert.equal(game.score, 480);
  assert.equal(game.queue.length, PREVIEW_COUNT);
  assert.equal(game.moves, null);
  assert.ok(game.play([50, 12, Direction.RIGHT]));
  game.undo();
  game.undo();
  assert.equal(game.score, 100);
  assert.ok(game.play([50, 12, Direction.RIGHT]));
});

test('random play ends with a full box', () => {
  const random = seededRandom(3);
  const game = new Game({ seed: 3 });
  let turns = 0;
  while (playRandomMove(game, random)) assert.ok(++turns < 3000);
  assert.equal(game.isOver, true);
  assert.equal(game.box.hasRoom(CAT_RADII[game.nextTier]), false);
  assert.ok(game.score > 0);
});
