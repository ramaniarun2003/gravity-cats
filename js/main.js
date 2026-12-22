import { SoundManager } from './audio/SoundManager.js';
import { CAT_NAMES, HAIRBALL } from './config.js';
import { DIFFICULTIES, isUnlocked } from './config/difficulties.js';
import { Game } from './game/Game.js';
import { Aimer } from './input/Aimer.js';
import { InputManager } from './input/InputManager.js';
import { Effects } from './render/Effects.js';
import { Renderer } from './render/Renderer.js';
import { StorageManager } from './storage/StorageManager.js';
import { Explainer } from './ui/Explainer.js';
import { Hud, pieceName } from './ui/Hud.js';
import { LevelPicker } from './ui/LevelPicker.js';

const LONGEST_FRAME = 0.05; // seconds; stops a jump after switching tabs

const newSeed = () => Math.floor(Math.random() * 0x100000000);
const capital = (text) => text[0].toUpperCase() + text.slice(1);

const storage = new StorageManager();
const sound = new SoundManager(storage.soundOn);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const effects = new Effects({ reducedMotion });
const hud = new Hud({ reducedMotion });
const renderer = new Renderer(document.querySelector('#board'), effects, { reducedMotion });
const input = new InputManager();
const aimer = new Aimer();
const levels = new LevelPicker(document.querySelector('#levels'), document.querySelector('#level-summary'));
const explainer = new Explainer(document.querySelector('#explainer'), (mechanic) => storage.markSeen(mechanic));
const game = new Game({ seed: newSeed() });
let hint = ''; // a short message after a move that isn't allowed
let gaps = []; // free spots, shown after a tap that found no room
let unlockedNow = []; // names of levels unlocked during this game

const unlockedLevels = (topTiers) => DIFFICULTIES.filter((level) => isUnlocked(level, topTiers));

/** Saves records, and announces any level this game has just unlocked. */
function keepRecords() {
  const { level } = game;
  if (game.score > storage.bestScore(level)) storage.setBestScore(level, game.score);
  if (game.highestTier > storage.highestTierFound) storage.highestTierFound = game.highestTier;
  const before = storage.topTiers;
  if (game.highestTier <= before[level]) return;
  storage.setTopTier(level, game.highestTier);
  const opened = unlockedLevels(storage.topTiers).filter((unlocked) => !isUnlocked(unlocked, before));
  for (const { name } of opened) {
    unlockedNow.push(name);
    effects.announce(`${name} unlocked!`, 8, 2.4);
    sound.unlock();
  }
}

function refreshHud() {
  keepRecords();
  hud.update(game, {
    // Storage may be blocked, so never show less than this game's own values.
    bestScore: Math.max(storage.bestScore(game.level), game.score),
    classicBest: storage.classicBest,
    highestTierFound: Math.max(storage.highestTierFound, game.highestTier),
    soundOn: sound.enabled,
    unlockedNow,
  });
  levels.update(game.level, storage.topTiers);
  explainNewMechanics();
}

/** Explains hairballs, tape and grumpy cats the first time each one turns up. */
function explainNewMechanics() {
  const appearing = {
    tape: Boolean(game.tape),
    hairball: game.queue.some((piece) => piece.tier === HAIRBALL),
    grumpy: game.queue.some((piece) => piece.grumpy),
  };
  for (const [mechanic, isHere] of Object.entries(appearing)) {
    if (isHere && !storage.hasSeen(mechanic)) explainer.explain(mechanic, game.rules);
  }
}

/** The piece drawn under the pointer, or waiting where it was placed. */
function currentGhost() {
  if (!game.canPlace || explainer.isOpen) return null;
  if (game.placement) return { piece: game.nextPiece, ...game.placement, fits: true, placed: true };
  const target = aimer.target(game);
  return target && { piece: game.nextPiece, ...target, placed: false };
}

function statusFor(ghost) {
  const name = pieceName(game.nextPiece);
  if (game.isOver) return `The box is full. There is no room for ${name}.`;
  if (game.isTumbling) return 'Tumbling…';
  if (hint) return hint;
  if (game.placement) return `${capital(name)} is ready. Now tip the box.`;
  if (!ghost) return `Tap a gap to place ${name}.`;
  return ghost.fits ? `${capital(name)} fits here.` : `No room here for ${name}.`;
}

function tip(direction) {
  if (explainer.isOpen) return;
  sound.wake();
  game.tip(direction);
}

function place(point) {
  if (explainer.isOpen) return;
  sound.wake();
  aimer.pointTo(point);
  game.place(point.x, point.y);
}

function startFresh(level = game.level) {
  effects.clear();
  renderer.reset();
  aimer.hide();
  unlockedNow = [];
  game.restart(newSeed(), level);
}

/** Each level keeps its own game, so switching never throws one away. */
function switchLevel(level) {
  if (level === game.level) return;
  storage.level = level;
  const saved = storage.loadGame(level);
  if (!saved) return startFresh(level);
  effects.clear();
  renderer.reset();
  aimer.hide();
  unlockedNow = [];
  game.load(saved);
}

const BLOCKED_HINTS = {
  'place-first': (name) => `Place ${name} in a gap first.`,
  'no-room': (name) => `No room there. The dots show where ${name} fits.`,
  taped: () => 'That flap is taped shut. Tip another way.',
};

game
  .on('change', () => { hint = ''; gaps = []; refreshHud(); })
  .on('turnEnd', () => storage.saveGame(game))
  .on('place', () => sound.place())
  .on('blocked', (reason) => {
    hint = BLOCKED_HINTS[reason](pieceName(game.nextPiece));
    if (reason === 'no-room') gaps = game.freeSpots();
    sound.refuse();
    hud.refuse();
  })
  .on('tip', (direction) => { aimer.hide(); sound.tip(); hud.nudgeBox(direction, 9); })
  .on('merge', (merge) => { sound.mew(merge.tier + 1, merge.multiplier); effects.celebrate(merge); })
  .on('clear', (clear) => { sound.sweep(); effects.puff(clear); })
  .on('hairball', (spot) => { sound.grumble(); effects.puff(spot); })
  .on('tape', () => sound.tape())
  .on('over', () => sound.gameOver());

input
  .on('aim', (point) => { aimer.pointTo(point); hint = ''; })
  .on('aimEnd', () => aimer.hide())
  .on('place', place)
  .on('tip', tip)
  .on('arrow', ({ direction, fine, repeat }) => {
    if (explainer.isOpen) return;
    // Arrow keys aim until the piece is placed, then they tip the box.
    if (game.placement) { if (!repeat) tip(direction); } else if (game.canPlace) { hint = ''; aimer.nudge(direction, fine); }
  })
  .on('confirm', () => { if (aimer.active && !game.placement) place(aimer); })
  .on('cancel', () => game.unplace())
  .on('undo', () => { renderer.reset(); game.undo(); })
  .on('restart', () => startFresh())
  .on('copyResult', () => hud.copyResult(`Gravity Cats (${game.rules.name}): ${game.score.toLocaleString()} points, biggest cat ${CAT_NAMES[game.highestTier]}`))
  .on('toggleSound', () => {
    sound.enabled = storage.soundOn = !sound.enabled;
    sound.wake();
    sound.mew(1);
    refreshHud();
  });

levels.on('choose', switchLevel);

// A saved level that has since become locked (storage was cleared in part) falls back to the first level.
const startLevel = unlockedLevels(storage.topTiers).some(({ id }) => id === storage.level) ? storage.level : DIFFICULTIES[0].id;
const saved = storage.loadGame(startLevel);
if (saved) game.load(saved);
else game.restart(newSeed(), startLevel);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(LONGEST_FRAME, Math.max(0, now - lastTime) / 1000);
  lastTime = now;
  game.update(dt);
  effects.update(dt);
  const ghost = currentGhost();
  hud.setStatus(statusFor(ghost));
  renderer.draw(game.box, now / 1000, ghost, gaps);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
