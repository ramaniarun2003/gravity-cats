import { SoundManager } from './audio/SoundManager.js';
import { CAT_NAMES } from './config.js';
import { Game } from './game/Game.js';
import { InputManager } from './input/InputManager.js';
import { Effects } from './render/Effects.js';
import { Renderer } from './render/Renderer.js';
import { StorageManager } from './storage/StorageManager.js';
import { Hud } from './ui/Hud.js';

const LONGEST_FRAME = 0.05; // seconds; stops a jump after switching tabs

const storage = new StorageManager();
const sound = new SoundManager(storage.soundOn);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const effects = new Effects({ reducedMotion });
const hud = new Hud({ reducedMotion });
const renderer = new Renderer(document.querySelector('#board'), effects);
const input = new InputManager();
const game = new Game();

function refreshHud() {
  if (game.score > storage.bestScore) storage.bestScore = game.score;
  if (game.highestTier > storage.highestTierFound) storage.highestTierFound = game.highestTier;
  hud.update(game, {
    // Storage may be blocked, so never show less than this game's own values.
    bestScore: Math.max(storage.bestScore, game.score),
    highestTierFound: Math.max(storage.highestTierFound, game.highestTier),
    soundOn: sound.enabled,
  });
}

game
  .on('change', refreshHud)
  .on('turnEnd', () => storage.saveGame(game))
  .on('blocked', (direction) => hud.nudgeBox(direction, 3))
  .on('tip', (direction) => { sound.tip(); hud.nudgeBox(direction, 9); })
  .on('merge', (merge) => { sound.mew(merge.tier + 1); effects.celebrate(merge); })
  .on('over', () => sound.gameOver());

input
  .on('tip', (direction) => { sound.unlock(); game.tip(direction); })
  .on('undo', () => game.undo())
  .on('restart', () => { effects.clear(); game.restart(); })
  .on('copyResult', () => hud.copyResult(`Gravity Cats: ${game.score.toLocaleString()} points, biggest cat ${CAT_NAMES[game.highestTier]}`))
  .on('toggleSound', () => {
    sound.enabled = storage.soundOn = !sound.enabled;
    sound.unlock();
    sound.mew(1);
    refreshHud();
  });

const saved = storage.loadGame();
if (saved) game.load(saved);
else game.restart();

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(LONGEST_FRAME, Math.max(0, now - lastTime) / 1000);
  lastTime = now;
  game.update(dt);
  effects.update(dt);
  renderer.draw(game.box, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
