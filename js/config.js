// Every number that affects difficulty or feel lives here.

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
  maxTime: 1.1,
};

export const SPAWN_CHANCES = [0.7, 0.25, 0.05]; // chance of tier 0, 1, 2
export const START_UNDOS = 3;
export const TOP_MERGE_POINTS = 5000;

const SMALLEST_RADIUS = 6.2;
const RADIUS_GROWTH = 1.2;

export const CAT_NAMES = [
  'Bean', 'Biscuit', 'Ginger', 'Domino', 'Patches',
  'Smokey', 'Latte', 'Tiger', 'Duchess', 'Cosmos',
];
export const TOP_TIER = CAT_NAMES.length - 1;
export const CAT_RADII = CAT_NAMES.map((_, tier) => SMALLEST_RADIUS * RADIUS_GROWTH ** tier);

export const STARTING_CATS = [
  { tier: 0, x: 16, y: 40 },
  { tier: 0, x: 39, y: 65 },
  { tier: 1, x: 62, y: 40 },
  { tier: 2, x: 85, y: 65 },
];

export function mergePoints(tier) {
  return tier === TOP_TIER ? TOP_MERGE_POINTS : 2 ** (tier + 2);
}
