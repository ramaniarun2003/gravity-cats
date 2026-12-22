import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { replay } from '../js/game/replay.js';
import { playRecordedGame, summarise } from '../tools/recorder.js';

const finalState = (game) => JSON.stringify({ ...game.toJSON(), history: null, undosLeft: null });

test('replaying a recorded game gives exactly the same game', () => {
  for (const seed of [1, 2, 3]) {
    const game = playRecordedGame(seed);
    assert.equal(game.isOver, true);
    assert.equal(finalState(replay(game)), finalState(game), `seed ${seed}`);
  }
});

test('frame rate and waiting between turns do not change the game', () => {
  const steady = playRecordedGame(5);
  const uneven = playRecordedGame(5, { idle: true });
  assert.equal(finalState(uneven), finalState(steady));
});

test('a game with undos replays the same', () => {
  const game = playRecordedGame(8, { undoEvery: 9 });
  assert.equal(finalState(replay(game)), finalState(game));
});

test('a replay survives being saved as text', () => {
  const game = playRecordedGame(4);
  const { seed, moves } = JSON.parse(JSON.stringify(game));
  assert.equal(finalState(replay({ seed, moves })), finalState(game));
});

test('recorded games still end the way they did when they were recorded', () => {
  const recordings = JSON.parse(readFileSync(new URL('./recordings.json', import.meta.url)));
  assert.ok(recordings.length >= 3);
  for (const recording of recordings) {
    const game = replay(recording);
    assert.deepEqual(summarise(game), recording, `seed ${recording.seed}`);
    assert.equal(game.isOver, true);
  }
});
