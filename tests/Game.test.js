import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAT_NAMES, COMBO_CAP, HAIRBALL, mergePoints } from '../js/config.js';
import { DIFFICULTIES, difficulty, isUnlocked } from '../js/config/difficulties.js';
import { Direction } from '../js/core/Direction.js';
import { seededRandom } from '../js/core/Random.js';
import { Game } from '../js/game/Game.js';

const PREVIEW_COUNT = difficulty('beginner').preview;
const START_UNDOS = difficulty('beginner').undos;
const newGame = (level) => new Game({ seed: 7, level });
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
  const [first, second] = game.queue.map((piece) => piece.tier);
  const before = game.box.cats.length;
  assert.ok(game.place(50, 12));
  assert.equal(game.box.cats.length, before, 'the cat is not in the box until the tip');
  game.tip(Direction.DOWN);
  assert.equal(game.box.cats.at(-1).tier, first);
  assert.equal(game.nextPiece.tier, second);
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
  assert.ok(game.box.fits(game.placement.x, game.placement.y, game.nextRadius));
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
    queue: [{ tier: 0, grumpy: 0 }, { tier: 0, grumpy: 0 }],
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
  const played = () => { for (let i = 0; i < 3; i++) game.play([50, 12, i]); return JSON.stringify(game.queue); };
  const first = played();
  for (let i = 0; i < 3; i++) game.undo();
  assert.equal(played(), first);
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
  assert.equal(game.box.hasRoom(game.nextRadius), false);
  assert.ok(game.score > 0);
});

/** Plays random legal moves until something happens or the game ends. */
function playUntil(game, done, random = seededRandom(5)) {
  while (!game.isOver && !done()) {
    let spot = null;
    while (!spot) spot = game.findSpot(random() * 100, random() * 100);
    let direction = Math.floor(random() * 4);
    while (game.isTaped(direction)) direction = (direction + 1) % 4;
    game.play([spot.x, spot.y, direction]);
  }
  return done();
}

test('each level sets its own cat sizes, undos and preview', () => {
  const sizes = DIFFICULTIES.map(({ id }) => newGame(id).box.radiusOf(4));
  assert.ok(sizes[0] < sizes[1] && sizes[1] < sizes[2]);
  assert.deepEqual(DIFFICULTIES.map(({ id }) => newGame(id).undosLeft), [3, 2, 1, 0, 0]);
  assert.deepEqual(DIFFICULTIES.map(({ id }) => newGame(id).queue.length), [2, 2, 1, 1, 1]);
});

test('levels without undo keep no history', () => {
  const game = newGame('advanced');
  playUntil(game, () => game.turns === 3);
  assert.equal(game.history.length, 0);
  assert.equal(game.canUndo, false);
});

test('only the harder levels have hairballs, tape and grumpy cats', () => {
  const seen = (level) => {
    const game = newGame(level);
    const found = { hairball: false, grumpy: false, tape: Boolean(game.tape) };
    game.on('newPiece', (piece) => {
      if (piece.tier === HAIRBALL) found.hairball = true;
      if (piece.grumpy) found.grumpy = true;
    });
    playUntil(game, () => game.turns >= 80);
    return found;
  };
  assert.deepEqual(seen('medium'), { hairball: false, grumpy: false, tape: false });
  assert.deepEqual(seen('hard'), { hairball: true, grumpy: false, tape: false });
  assert.deepEqual(seen('advanced'), { hairball: true, grumpy: false, tape: true });
  assert.deepEqual(seen('extreme'), { hairball: true, grumpy: true, tape: true });
});

test('a hairball is placed like a cat and clearing it scores', () => {
  const game = newGame('hard');
  const { radius: hairball, clearPoints } = difficulty('hard').hairballs;
  const biscuit = game.box.radiusOf(1);
  const cleared = [];
  game.on('clear', (clear) => cleared.push(clear));
  // Everything is tipped left, so the pieces stay pressed together against the left wall.
  const row = 100 - biscuit;
  game.load({
    ...JSON.parse(state(game)),
    box: {
      direction: Direction.LEFT,
      nextId: 3,
      cats: [{ id: 1, tier: 1, x: 2 * hairball + biscuit, y: row }, { id: 2, tier: HAIRBALL, x: hairball, y: 20 }],
    },
    queue: [{ tier: HAIRBALL, grumpy: 0 }],
  });
  assert.equal(game.nextRadius, hairball);
  game.play([hairball, row, Direction.LEFT]); // a hairball between the wall and the Biscuit
  assert.equal(game.box.cats.length, 3);
  game.queue = [{ tier: 1, grumpy: 0 }];
  game.play([2 * hairball + 3 * biscuit + 4, row, Direction.LEFT]); // a second Biscuit slides into the first
  assert.equal(cleared.length, 1);
  assert.equal(game.hairballsCleared, 1);
  assert.equal(game.score, mergePoints(1) + clearPoints);
  assert.equal(game.box.cats.filter((cat) => cat.isHairball).length, 1, 'the far hairball stays');
});

test('the taped flap cannot be used', () => {
  const game = newGame('advanced');
  const blocked = [];
  game.on('blocked', (reason) => blocked.push(reason));
  game.place(50, 12);
  game.tip(game.tape.direction);
  assert.deepEqual(blocked, ['taped']);
  assert.equal(game.isTumbling, false);
  assert.ok(game.placement, 'the cat stays where it was placed');
});

test('the tape moves every 5 turns and warns one turn ahead', () => {
  const game = newGame('advanced');
  const { every } = difficulty('advanced').tape;
  const log = [];
  for (let turn = 1; turn <= every * 3 && !game.isOver; turn++) {
    const before = game.tape.direction;
    playUntil(game, () => game.turns === turn);
    log.push({ turn, moved: game.tape.direction !== before, warned: game.tape.next !== null, was: before, now: game.tape.direction });
  }
  for (const { turn, moved, warned } of log) {
    assert.equal(moved, turn % every === 0, `turn ${turn} moved`);
    assert.equal(warned, turn % every === every - 1, `turn ${turn} warned`);
  }
});

test('the tape goes where the warning said', () => {
  const game = newGame('advanced');
  playUntil(game, () => game.tape.next !== null);
  const promised = game.tape.next;
  assert.notEqual(promised, game.tape.direction);
  playUntil(game, () => game.tape.next === null);
  assert.equal(game.tape.direction, promised);
});

test('a grumpy cat left alone for 8 turns becomes a hairball', () => {
  const game = newGame('extreme');
  const turned = [];
  game.on('hairball', (spot) => turned.push(spot));
  game.load({
    ...JSON.parse(state(game)),
    box: { direction: Direction.DOWN, nextId: 1, cats: [] },
    queue: [{ tier: 2, grumpy: 8 }],
  });
  const anyOpenFlap = () => (game.isTaped(Direction.DOWN) ? Direction.LEFT : Direction.DOWN);
  game.play([50, 80, anyOpenFlap()]);
  const grumpy = () => game.box.cats.find((cat) => cat.grumpy);
  assert.equal(grumpy().grumpy, 7);
  const dropHairball = (x) => {
    game.queue = [{ tier: HAIRBALL, grumpy: 0 }]; // hairballs never merge, so nothing can cure the cat
    game.play([x, 12, anyOpenFlap()]);
  };
  for (let turn = 0; turn < 6; turn++) dropHairball(10 + turn * 14);
  assert.equal(grumpy().grumpy, 1);
  assert.equal(turned.length, 0);
  dropHairball(90);
  assert.equal(turned.length, 1);
  assert.equal(grumpy(), undefined);
  assert.equal(game.box.cats.filter((cat) => cat.isHairball).length, 8);
});

test('undo brings back tape, countdowns and hairballs', () => {
  const game = newGame('extreme');
  game.rules = { ...game.rules, undos: 1 }; // Extreme has no undo; this checks the snapshot is complete anyway
  game.undosLeft = 1;
  playUntil(game, () => game.turns === 12);
  const before = state(game.toJSON().box) + JSON.stringify([game.tape, game.queue, game.turns]);
  playUntil(game, () => game.turns === 13);
  game.undo();
  assert.equal(state(game.toJSON().box) + JSON.stringify([game.tape, game.queue, game.turns]), before);
});

test('a saved game remembers its level', () => {
  const game = newGame('hard');
  playUntil(game, () => game.turns === 5);
  const copy = new Game();
  copy.load(JSON.parse(state(game)));
  assert.equal(copy.level, 'hard');
  assert.equal(copy.box.radiusOf(3), game.box.radiusOf(3));
  assert.equal(state(copy), state(game));
});

test('Advanced unlocks with a Tiger on Hard, Extreme with a Duchess on Advanced', () => {
  const tiger = CAT_NAMES.indexOf('Tiger');
  const duchess = CAT_NAMES.indexOf('Duchess');
  const open = (topTiers) => DIFFICULTIES.filter((level) => isUnlocked(level, topTiers)).map((level) => level.id);
  assert.deepEqual(open({}), ['beginner', 'medium', 'hard']);
  assert.deepEqual(open({ beginner: 9, medium: 9, hard: tiger - 1 }), ['beginner', 'medium', 'hard']);
  assert.deepEqual(open({ hard: tiger }), ['beginner', 'medium', 'hard', 'advanced']);
  assert.deepEqual(open({ hard: tiger, advanced: duchess - 1 }), ['beginner', 'medium', 'hard', 'advanced']);
  assert.deepEqual(open({ hard: tiger, advanced: duchess }), ['beginner', 'medium', 'hard', 'advanced', 'extreme']);
});
