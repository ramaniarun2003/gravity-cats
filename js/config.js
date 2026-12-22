// Numbers shared by every level: physics, turn timing, placement and scoring.
// What differs between levels is in config/difficulties.js.

export const BOX_SIZE = 100; // world units; the canvas scales this to pixels
export const TIME_STEP = 1 / 120;

export const PHYSICS = {
  gravity: 900,
  damping: 0.985,
  maxSpeed: 330,
  solverPasses: 6,
  mergeReach: 0.25, // how close matching cats must be to merge
  growRate: 0.12, // how quickly a merged cat swells to full size
};

export const TURN = {
  calmSpeed: 14, // slower than this counts as landed
  calmTime: 0.06,
  minTime: 0.25,
  maxTime: 2, // a restless pile is frozen after this long
};

export const PLACEMENT = {
  grid: 0.5, // cats are placed on this grid, so a move is the same on every device
  squeeze: 0.4, // how far a new cat may overlap its neighbours
  snapReach: 7, // a tap this close to a free gap is moved into it
};

export const SPAWN_CHANCES = [0.7, 0.25, 0.05]; // chance of tier 0, 1, 2
export const COMBO_CAP = 8; // the nth merge in one tip scores n times, up to this
export const TOP_MERGE_POINTS = 5000;

export const CAT_NAMES = [
  'Bean', 'Biscuit', 'Ginger', 'Domino', 'Patches',
  'Smokey', 'Latte', 'Tiger', 'Duchess', 'Cosmos',
];
export const TOP_TIER = CAT_NAMES.length - 1;

export const HAIRBALL = -1; // the tier of a hairball, which is not a cat and never merges

export const STARTING_CATS = [
  { tier: 0, x: 16, y: 40 },
  { tier: 0, x: 39, y: 65 },
  { tier: 1, x: 62, y: 40 },
  { tier: 2, x: 85, y: 65 },
];

export function mergePoints(tier) {
  return tier === TOP_TIER ? TOP_MERGE_POINTS : 4 << tier;
}

export function comboMultiplier(combo) {
  return Math.min(combo, COMBO_CAP);
}
