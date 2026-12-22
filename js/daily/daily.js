import { DAILY_EPOCH, DAILY_LEVELS } from '../config/daily.js';
import { dayFromKey, dayKey, weekdayOf } from '../core/days.js';

/**
 * Today's challenge. Everyone gets the same level and seed for the same calendar date,
 * each by their own local clock.
 * @returns {{day: number, number: number, level: string, seed: number}}
 */
export function dailyFor(day) {
  return {
    day,
    number: day - dayFromKey(DAILY_EPOCH) + 1,
    level: DAILY_LEVELS[weekdayOf(day)],
    seed: hash(`gravity-cats-daily-${dayKey(day)}`),
  };
}

/** FNV-1a: a small, well-spread 32-bit hash of a string. */
function hash(text) {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 0x01000193);
  return value >>> 0;
}
