import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DAILY_EPOCH, DAILY_LEVELS, STREAK } from '../js/config/daily.js';
import { DIFFICULTIES } from '../js/config/difficulties.js';
import { dayFromKey, dayKey, dayNumber, firstOfMonth, partsOf, weekdayOf } from '../js/core/days.js';
import { dailyFor } from '../js/daily/daily.js';
import { complete, DONE, FROZEN, newStreak, settle } from '../js/daily/streak.js';

const finish = (streak, ...days) => days.reduce((result, day) => complete(result, day), streak);

test('days are counted by the local calendar date', () => {
  assert.equal(dayNumber(new Date(2026, 11, 22, 0, 0, 1)), dayNumber(new Date(2026, 11, 22, 23, 59, 59)));
  assert.equal(dayNumber(new Date(2026, 11, 23, 0, 0, 0)) - dayNumber(new Date(2026, 11, 22, 23, 59, 59)), 1);
  assert.equal(dayKey(dayFromKey('2027-03-01')), '2027-03-01');
  assert.equal(dayFromKey('2027-03-01') - dayFromKey('2027-02-28'), 1);
  assert.equal(weekdayOf(dayFromKey('2026-12-22')), 2, 'a Tuesday');
  assert.deepEqual(partsOf(firstOfMonth(2026, 12)), { year: 2027, month: 0, date: 1 });
});

test('the daily is the same for everyone on the same date, and different each day', () => {
  const first = dayFromKey(DAILY_EPOCH);
  assert.deepEqual(dailyFor(first), dailyFor(first));
  assert.equal(dailyFor(first).number, 1);
  assert.equal(dailyFor(first + 30).number, 31);
  const seeds = new Set(Array.from({ length: 365 }, (_, i) => dailyFor(first + i).seed));
  assert.equal(seeds.size, 365);
  assert.ok([...seeds].every((seed) => Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff));
});

test('the daily level rotates through the week and is always a real level', () => {
  const first = dayFromKey(DAILY_EPOCH);
  const week = Array.from({ length: 7 }, (_, i) => dailyFor(first + i).level);
  assert.deepEqual(Array.from({ length: 7 }, (_, i) => dailyFor(first + 7 + i).level), week);
  assert.ok(new Set(week).size >= 4);
  assert.ok(DAILY_LEVELS.every((id) => DIFFICULTIES.some((level) => level.id === id)));
  assert.equal(dailyFor(dayFromKey('2026-12-27')).level, DAILY_LEVELS[0], 'Sunday uses the first entry');
});

test('finishing the daily on consecutive days builds a streak', () => {
  const streak = finish(newStreak(), 100, 101, 102);
  assert.equal(streak.current, 3);
  assert.equal(streak.longest, 3);
  assert.deepEqual(streak.days, { 100: DONE, 101: DONE, 102: DONE });
});

test('finishing the same day twice counts once', () => {
  assert.equal(finish(newStreak(), 100, 100, 100).current, 1);
});

test('every 7 days earns a freeze, and no more than 2 are held', () => {
  const days = (count) => Array.from({ length: count }, (_, i) => 100 + i);
  assert.equal(finish(newStreak(), ...days(6)).freezes, 0);
  assert.equal(finish(newStreak(), ...days(7)).freezes, 1);
  assert.equal(finish(newStreak(), ...days(14)).freezes, 2);
  assert.equal(finish(newStreak(), ...days(28)).freezes, STREAK.maxFreezes);
});

test('a missed day uses a freeze automatically and the streak carries on', () => {
  let streak = finish(newStreak(), 100, 101, 102, 103, 104, 105, 106); // 7 days: one freeze
  streak = complete(streak, 108); // missed 107
  assert.equal(streak.current, 8);
  assert.equal(streak.freezes, 0);
  assert.equal(streak.days[107], FROZEN);
  assert.equal(streak.days[108], DONE);
});

test('a missed day with no freeze ends the streak, and the longest is kept', () => {
  let streak = finish(newStreak(), 100, 101, 102);
  streak = settle(streak, 105);
  assert.equal(streak.current, 0);
  assert.equal(streak.longest, 3);
  streak = complete(streak, 105);
  assert.equal(streak.current, 1);
  assert.equal(streak.longest, 3);
});

test('two freezes cover two missed days, and a third ends the streak', () => {
  const fourteen = finish(newStreak(), ...Array.from({ length: 14 }, (_, i) => 100 + i)); // last day 113, 2 freezes
  const twoMissed = complete(fourteen, 116);
  assert.equal(twoMissed.current, 15);
  assert.deepEqual([twoMissed.days[114], twoMissed.days[115], twoMissed.freezes], [FROZEN, FROZEN, 0]);
  const threeMissed = complete(fourteen, 117);
  assert.equal(threeMissed.current, 1);
  assert.equal(threeMissed.longest, 14);
});

test('settling does not touch today, a streak not yet started, or the original', () => {
  const streak = finish(newStreak(), 100, 101);
  const before = JSON.stringify(streak);
  assert.equal(settle(streak, 102).current, 2, 'today is still open');
  assert.equal(settle(streak, 101).current, 2);
  assert.equal(JSON.stringify(streak), before);
  assert.deepEqual(settle(newStreak(), 500), newStreak());
});

test('a streak survives being saved as JSON', () => {
  const streak = JSON.parse(JSON.stringify(finish(newStreak(), 100, 101)));
  assert.equal(complete(streak, 102).current, 3);
});
