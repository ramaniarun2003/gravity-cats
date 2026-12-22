// The daily challenge and its streak.

export const DAILY_EPOCH = '2026-12-22'; // the local date of Daily #1

// Which level the daily uses on each weekday, Sunday first. Everyone can play it, unlocked or not.
export const DAILY_LEVELS = ['extreme', 'beginner', 'medium', 'hard', 'medium', 'advanced', 'hard'];

export const STREAK = {
  freezeEvery: 7, // days of streak that earn one freeze
  maxFreezes: 2,
  daysKept: 400, // how much calendar history is stored
};
