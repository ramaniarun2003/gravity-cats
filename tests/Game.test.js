import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Direction } from '../js/core/Direction.js';
import { Game } from '../js/game/Game.js';
import { seededRandom } from '../tools/random.js';

const newGame = () => new Game({ random: seededRandom(7) });
const finishTurn = (game) => { while (game.isTumbling) game.step(); };

test('tipping the way the box already leans does nothing', () => {
  const game = newGame();
  let blocked = 0;
  game.on('blocked', () => blocked++);
  game.tip(Direction.DOWN);
  assert.equal(blocked, 1);
  assert.equal(game.isTumbling, false);
});

test('each turn lets in one cat', () => {
  const game = newGame();
  let merges = 0;
  game.on('merge', () => merges++);
  const before = game.box.cats.length;
  game.tip(Direction.LEFT);
  finishTurn(game);
  assert.equal(game.box.cats.length, before - merges + 1);
});

test('a tip made mid-tumble is played next', () => {
  const game = newGame();
  const tips = [];
  game.on('tip', (direction) => tips.push(direction));
  game.tip(Direction.LEFT);
  game.tip(Direction.UP);
  finishTurn(game);
  assert.deepEqual(tips, [Direction.LEFT, Direction.UP]);
});

test('undo restores the board and score', () => {
  const game = newGame();
  const before = JSON.stringify([game.box, game.score]);
  game.tip(Direction.LEFT);
  finishTurn(game);
  game.undo();
  assert.equal(JSON.stringify([game.box, game.score]), before);
  assert.equal(game.undosLeft, 2);
  assert.equal(game.canUndo, false);
});

test('a saved game loads back the same', () => {
  const game = newGame();
  game.tip(Direction.LEFT);
  finishTurn(game);
  const saved = JSON.parse(JSON.stringify(game));
  const copy = newGame();
  copy.load(saved);
  assert.deepEqual(JSON.parse(JSON.stringify(copy)), saved);
});

test('random play ends with a full box', () => {
  const random = seededRandom(3);
  const game = new Game({ random });
  let turns = 0;
  while (!game.isOver && turns++ < 2000) {
    game.tip(Math.floor(random() * 4));
    finishTurn(game);
  }
  assert.equal(game.isOver, true);
  assert.ok(game.score > 0);
});
