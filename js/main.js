import { SoundManager } from './audio/SoundManager.js';
import { CAT_NAMES } from './config.js';
import { Game } from './game/Game.js';
import { Aimer } from './input/Aimer.js';
import { InputManager } from './input/InputManager.js';
import { Effects } from './render/Effects.js';
import { Renderer } from './render/Renderer.js';
import { StorageManager } from './storage/StorageManager.js';
import { Hud } from './ui/Hud.js';

const LONGEST_FRAME = 0.05; // seconds; stops a jump after switching tabs

const newSeed = () => Math.floor(Math.random() * 0x100000000);

const storage = new StorageManager();
const sound = new SoundManager(storage.soundOn);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const effects = new Effects({ reducedMotion });
const hud = new Hud({ reducedMotion });
const renderer = new Renderer(document.querySelector('#board'), effects, { reducedMotion });
const input = new InputManager();
const aimer = new Aimer();
const game = new Game({ seed: newSeed() });
let hint = ''; // a short message after a move that isn't allowed
let gaps = []; // free spots, shown after a tap that found no room

function refreshHud() {
  if (game.score > storage.bestScore()) storage.setBestScore(game.score);
  if (game.highestTier > storage.highestTierFound) storage.highestTierFound = game.highestTier;
  hud.update(game, {
    // Storage may be blocked, so never show less than this game's own values.
    bestScore: Math.max(storage.bestScore(), game.score),
    classicBest: storage.classicBest,
    highestTierFound: Math.max(storage.highestTierFound, game.highestTier),
    soundOn: sound.enabled,
  });
}

/** The cat drawn under the pointer, or waiting where it was placed. */
function currentGhost() {
  if (!game.canPlace) return null;
  if (game.placement) return { tier: game.nextTier, ...game.placement, fits: true, placed: true };
  const target = aimer.target(game);
  return target && { tier: game.nextTier, ...target, placed: false };
}

function statusFor(ghost) {
  const name = CAT_NAMES[game.nextTier];
  if (game.isOver) return `The box is full. There is no room for ${name}.`;
  if (game.isTumbling) return 'Tumbling…';
  if (hint) return hint;
  if (game.placement) return `${name} is ready. Now tip the box.`;
  if (!ghost) return `Tap a gap to place ${name}.`;
  return ghost.fits ? `${name} fits here.` : `No room here for ${name}.`;
}

function tip(direction) {
  sound.unlock();
  game.tip(direction);
}

function place(point) {
  sound.unlock();
  aimer.pointTo(point);
  game.place(point.x, point.y);
}

game
  .on('change', () => { hint = ''; gaps = []; refreshHud(); })
  .on('turnEnd', () => storage.saveGame(game))
  .on('place', () => sound.place())
  .on('blocked', (reason) => {
    const name = CAT_NAMES[game.nextTier];
    if (reason === 'place-first') {
      hint = `Place ${name} in a gap first.`;
    } else {
      hint = `No room there. The dots show where ${name} fits.`;
      gaps = game.freeSpots();
    }
    hud.refuse();
  })
  .on('tip', (direction) => { aimer.hide(); sound.tip(); hud.nudgeBox(direction, 9); })
  .on('merge', (merge) => { sound.mew(merge.tier + 1, merge.multiplier); effects.celebrate(merge); })
  .on('over', () => sound.gameOver());

input
  .on('aim', (point) => { aimer.pointTo(point); hint = ''; })
  .on('aimEnd', () => aimer.hide())
  .on('place', place)
  .on('tip', tip)
  .on('arrow', ({ direction, fine, repeat }) => {
    // Arrow keys aim until the cat is placed, then they tip the box.
    if (game.placement) { if (!repeat) tip(direction); } else if (game.canPlace) { hint = ''; aimer.nudge(direction, fine); }
  })
  .on('confirm', () => { if (aimer.active && !game.placement) place(aimer); })
  .on('cancel', () => game.unplace())
  .on('undo', () => { renderer.reset(); game.undo(); })
  .on('restart', () => { effects.clear(); renderer.reset(); aimer.hide(); game.restart(newSeed()); })
  .on('copyResult', () => hud.copyResult(`Gravity Cats: ${game.score.toLocaleString()} points, biggest cat ${CAT_NAMES[game.highestTier]}`))
  .on('toggleSound', () => {
    sound.enabled = storage.soundOn = !sound.enabled;
    sound.unlock();
    sound.mew(1);
    refreshHud();
  });

const saved = storage.loadGame();
if (saved) game.load(saved);
else game.restart(newSeed());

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
