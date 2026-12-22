import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Analytics } from '../js/analytics/Analytics.js';
import { EVENTS } from '../js/config/analytics.js';

function browser(today = 100, saved = {}) {
  const sent = [];
  const store = { value: saved };
  const memory = { read: () => store.value, write: (value) => { store.value = JSON.parse(JSON.stringify(value)); } };
  const on = (day) => new Analytics({ send: (...args) => sent.push(args), memory, today: day });
  return { sent, names: () => sent.map(([name]) => name), on, analytics: on(today), store };
}

test('only the eight agreed events exist', () => {
  assert.deepEqual(Object.values(EVENTS).sort(), [
    'challenge-link-copied', 'challenge-link-opened', 'daily-finished', 'first-game-finished',
    'first-game-started', 'returned-on-a-later-day', 'second-game-started', 'visit',
  ]);
});

test('a first visit, first game and second game are each counted once', () => {
  const { analytics, names } = browser();
  analytics.visit();
  analytics.gameStarted();
  analytics.gameFinished();
  analytics.gameStarted();
  analytics.gameFinished();
  analytics.gameStarted();
  analytics.gameFinished();
  assert.deepEqual(names(), ['visit', 'first-game-started', 'first-game-finished', 'second-game-started']);
});

test('a finished scored daily is counted, practice is not', () => {
  const { analytics, names } = browser();
  analytics.gameFinished({ scoredDaily: true });
  analytics.gameFinished({ scoredDaily: false });
  assert.deepEqual(names(), ['first-game-finished', 'daily-finished']);
});

test('coming back on a later day is counted once that day', () => {
  const { on, names } = browser();
  on(100).visit();
  on(100).visit();
  assert.deepEqual(names(), ['visit', 'visit'], 'same day: not a return');
  on(101).visit();
  on(101).visit();
  on(105).visit();
  assert.deepEqual(names().filter((name) => name === 'returned-on-a-later-day').length, 2);
});

test('challenge links are counted when copied and when opened', () => {
  const { analytics, names } = browser();
  analytics.challengeCopied();
  analytics.challengeOpened();
  assert.deepEqual(names(), ['challenge-link-copied', 'challenge-link-opened']);
});

test('nothing but a fixed event name is ever sent', () => {
  const { analytics, sent, store } = browser();
  analytics.visit();
  analytics.gameStarted();
  analytics.gameFinished({ scoredDaily: true, score: 99999, nickname: 'Zoë' });
  analytics.challengeCopied('Zoë', 5000);
  analytics.challengeOpened({ nickname: 'Zoë', score: 5000 });
  const allowed = new Set(Object.values(EVENTS));
  for (const args of sent) {
    assert.equal(args.length, 1);
    assert.ok(allowed.has(args[0]), args[0]);
  }
  assert.deepEqual(Object.keys(store.value).sort(), ['finished', 'firstDay', 'lastReturn', 'started'], 'the local tally holds counts and days only');
});

test('a failing sender never breaks the game', () => {
  const analytics = new Analytics({ send: () => { throw new Error('offline'); }, memory: { read: () => ({}), write: () => {} }, today: 1 });
  assert.doesNotThrow(() => { analytics.visit(); analytics.gameStarted(); analytics.gameFinished(); });
});
