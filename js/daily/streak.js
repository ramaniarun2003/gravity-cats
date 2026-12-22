import { STREAK } from '../config/daily.js';

export const DONE = 1;
export const FROZEN = 2;

/**
 * A streak of finished dailies. Plain data, so it can be saved as JSON:
 * { current, longest, last, freezes, days } where last is the day number most recently covered
 * (finished or frozen) and days maps a day number to DONE or FROZEN.
 */
export function newStreak() {
  return { current: 0, longest: 0, last: null, freezes: 0, days: {} };
}

/**
 * Brings a streak up to date for today without finishing today. Each missed day uses a freeze
 * if one is held; the first missed day without one ends the streak.
 */
export function settle(streak, today) {
  const result = { ...streak, days: { ...streak.days } };
  if (result.last === null) return result;
  for (let day = result.last + 1; day < today && result.current > 0; day++) {
    if (result.freezes > 0) {
      result.freezes--;
      result.days[day] = FROZEN;
      result.last = day;
    } else {
      result.current = 0;
    }
  }
  return result;
}

/** Records that the daily for a day was finished. Every 7 days in a row earns a freeze, up to 2 held. */
export function complete(streak, day) {
  const result = settle(streak, day);
  if (result.days[day] === DONE) return result;
  result.days[day] = DONE;
  if (result.last !== null && day <= result.last) return result; // an older day finished late doesn't change the streak
  result.current = result.last === day - 1 && result.current > 0 ? result.current + 1 : 1;
  result.longest = Math.max(result.longest, result.current);
  result.last = day;
  if (result.current % STREAK.freezeEvery === 0) result.freezes = Math.min(STREAK.maxFreezes, result.freezes + 1);
  for (const old of Object.keys(result.days)) if (Number(old) < day - STREAK.daysKept) delete result.days[old];
  return result;
}
