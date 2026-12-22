import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACHIEVEMENTS, newlyEarned } from '../js/config/achievements.js';
import { BOX_COLORS, BOX_PATTERNS } from '../js/config/themes.js';
import { cleanNickname } from '../js/core/text.js';
import { decodeChallenge, encodeChallenge } from '../js/share/challengeCode.js';
import { dailyShareText } from '../js/share/shareText.js';
import { decodeBackup, encodeBackup } from '../js/storage/backup.js';

test('a challenge survives the trip through a link', () => {
  for (const challenge of [
    { level: 'beginner', seed: 0, score: 0, nickname: '' },
    { level: 'hard', seed: 4294967295, score: 15672, nickname: 'Ramani' },
    { level: 'extreme', seed: 123456789, score: 99999999, nickname: 'Zoë 猫 d\'Arc' },
  ]) {
    const code = encodeChallenge(challenge);
    assert.match(code, /^[a-z0-9-]+$/, 'letters, digits and hyphens only');
    assert.deepEqual(decodeChallenge(code), challenge);
  }
});

test('a challenge link that is wrong in any way is refused', () => {
  const good = encodeChallenge({ level: 'medium', seed: 77, score: 500, nickname: 'Sam' });
  assert.ok(decodeChallenge(good));
  for (const bad of [
    '', null, undefined, 'hello', good.toUpperCase(), `${good}-extra`, ` ${good}`, good.replace('c1', 'c2'),
    'c1-9-25-dw-n53616d', // no such level
    'c1-1-zzzzzzz-dw-n53616d', // seed too big
    'c1-1-25-zzzzzz-n53616d', // score too big
    'c1-1-25-dw-n5', // half a byte
    'c1-1-25-dw-nff', // not UTF-8
    'c1-1--dw-n53616d', 'c1-1-25-dw', 'c1-1-25-dw-53616d',
    `c1-1-25-dw-n${'41'.repeat(49)}`, // nickname too long to be real
    'c1-1-2 5-dw-n53616d', 'c1-1-25-dw-n53616d<script>',
  ]) assert.equal(decodeChallenge(bad), null, String(bad));
});

test('a nickname in a link is cleaned before it is used', () => {
  const hex = (text) => Array.from(new TextEncoder().encode(text), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const sneaky = decodeChallenge(`c1-0-1-1-n${hex('<b>x</b>\u0000‮\n  y')}`);
  assert.equal(sneaky.nickname, '<b>x</b> y', 'markup is kept as plain text; control and direction characters are gone');
  assert.equal(decodeChallenge(`c1-0-1-1-n${hex('abcdefghijklmnopqrstuvwxyz')}`).nickname, 'abcdefghijkl');
  assert.equal(cleanNickname('   lots   of   space   '), 'lots of spac');
  assert.equal(cleanNickname(null), '');
});

test('the daily share text has the number, level, score, biggest cat, streak and link', () => {
  const text = dailyShareText({ number: 12, levelName: 'Hard', score: 4320, highestTier: 7, streak: 5, link: 'https://example.test/#c1-2-a-b-n' });
  assert.equal(text, 'Gravity Cats Daily #12 (Hard)\nScore: 4,320\nBiggest cat: Tiger\nStreak: 5 days\nhttps://example.test/#c1-2-a-b-n');
  assert.match(dailyShareText({ number: 1, levelName: 'Hard', score: 1, highestTier: 0, streak: 1, link: '' }), /Streak: 1 day\n/);
  assert.doesNotMatch(text, /\p{Extended_Pictographic}/u, 'no emoji');
});

test('a backup code restores progress and nothing else', () => {
  const values = { best: '4321', 'best-hard': '900', 'top-hard': '7', profile: '{"nickname":"Zoë"}', streak: '{"current":3}', 'seen-tape': '1', 'game-hard': '{"big":"game"}', evil: 'x' };
  const code = encodeBackup(values);
  assert.match(code, /^gcb1-[A-Za-z0-9_-]+$/);
  const { 'game-hard': _game, evil: _evil, ...progress } = values;
  assert.deepEqual(decodeBackup(code), progress);
  assert.deepEqual(decodeBackup(`  ${code}\n`), progress, 'spaces around a pasted code are fine');
});

test('a backup code that is wrong in any way is refused', () => {
  const pack = (value) => `gcb1-${Buffer.from(JSON.stringify(value)).toString('base64url')}`;
  for (const bad of ['', null, 'gcb1-', 'gcb1-!!!!', 'nonsense', pack([1, 2]), pack('text'), pack({ evil: 'x' }), pack({ best: 5 }), pack({ __proto__: 'x' }), `gcb1-${'A'.repeat(70000)}`]) {
    assert.equal(decodeBackup(bad), null, String(bad).slice(0, 30));
  }
  assert.deepEqual(decodeBackup(pack({ best: '5', evil: 'x', 'best-hard': 7 })), { best: '5' }, 'unknown keys and non-text values are dropped');
});

test('there are 12 achievements, each unlocking a different colour or pattern that exists', () => {
  assert.equal(ACHIEVEMENTS.length, 12);
  const rewards = ACHIEVEMENTS.map(({ reward }) => (reward.color ? `color:${reward.color}` : `pattern:${reward.pattern}`));
  assert.equal(new Set(rewards).size, 12);
  for (const { reward } of ACHIEVEMENTS) {
    const item = reward.color ? BOX_COLORS.find(({ id }) => id === reward.color) : BOX_PATTERNS.find(({ id }) => id === reward.pattern);
    assert.ok(item && !item.free, JSON.stringify(reward));
  }
  const locked = [...BOX_COLORS, ...BOX_PATTERNS].filter((item) => !item.free);
  assert.equal(locked.length, 12, 'everything that is locked can be earned');
});

test('achievements are earned by play, once', () => {
  const quiet = { level: 'beginner', score: 100, highestTier: 3, bestCombo: 1, hairballsCleared: 0, grumpyTurned: 0, undosUsed: 0, undosAllowed: 3, isOver: false, streak: 0, beatChallenge: false };
  const ids = (summary, have = []) => newlyEarned(summary, have).map(({ id }) => id);
  assert.deepEqual(ids(quiet), []);
  assert.deepEqual(ids({ ...quiet, bestCombo: 3 }), ['chain']);
  assert.deepEqual(ids({ ...quiet, bestCombo: 5 }, ['chain']), ['avalanche']);
  assert.deepEqual(ids({ ...quiet, highestTier: 9 }), ['tiger', 'duchess', 'cosmos']);
  assert.deepEqual(ids({ ...quiet, score: 5000 }), ['no-take-backs'], 'Beginner is too easy for Full house');
  assert.deepEqual(ids({ ...quiet, score: 5000, level: 'medium', undosUsed: 1 }), ['full-house']);
  assert.deepEqual(ids({ ...quiet, score: 5000, level: 'advanced', undosAllowed: 0 }), ['full-house'], 'no undo to hold back on Advanced');
  assert.deepEqual(ids({ ...quiet, level: 'extreme', undosAllowed: 0, score: 3000 }), ['cat-whisperer']);
  assert.deepEqual(ids({ ...quiet, level: 'extreme', undosAllowed: 0, score: 3000, grumpyTurned: 1 }), []);
  assert.deepEqual(ids({ ...quiet, hairballsCleared: 6 }), ['clean-sweep']);
  assert.deepEqual(ids({ ...quiet, streak: 7 }), ['week-of-cats']);
  assert.deepEqual(ids({ ...quiet, beatChallenge: true }), ['rival']);
});
