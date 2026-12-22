// Calendar days as whole numbers, so days can be compared and counted without time zones getting in the way.
// A day number is the count of days since 1970-01-01 for a calendar date, wherever the player is.

const MS_PER_DAY = 86400000;

/** The day number of a Date's local calendar date. */
export function dayNumber(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY);
}

/** The day number of a 'YYYY-MM-DD' string. */
export function dayFromKey(key) {
  const [year, month, day] = key.split('-').map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

/** 'YYYY-MM-DD' for a day number. */
export function dayKey(day) {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

/** 0 for Sunday to 6 for Saturday. */
export function weekdayOf(day) {
  return new Date(day * MS_PER_DAY).getUTCDay();
}

/** { year, month (0-11), date } for a day number. */
export function partsOf(day) {
  const date = new Date(day * MS_PER_DAY);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth(), date: date.getUTCDate() };
}

/** The day number of the first of a month. Months outside 0-11 roll into the next or previous year. */
export function firstOfMonth(year, month) {
  return Math.floor(Date.UTC(year, month, 1) / MS_PER_DAY);
}
