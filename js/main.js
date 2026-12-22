import { Analytics } from './analytics/Analytics.js';
import { createSender } from './analytics/sender.js';
import { SoundManager } from './audio/SoundManager.js';
import { CAT_NAMES, HAIRBALL } from './config.js';
import { ACHIEVEMENTS, newlyEarned } from './config/achievements.js';
import { DIFFICULTIES, difficulty, isUnlocked } from './config/difficulties.js';
import { dayNumber } from './core/days.js';
import { dailyFor } from './daily/daily.js';
import { complete, settle } from './daily/streak.js';
import { Haptics } from './feedback/Haptics.js';
import { Game } from './game/Game.js';
import { Aimer } from './input/Aimer.js';
import { InputManager } from './input/InputManager.js';
import { Effects } from './render/Effects.js';
import { Renderer } from './render/Renderer.js';
import { Mode, Session } from './session/Session.js';
import { decodeChallenge, encodeChallenge } from './share/challengeCode.js';
import { dailyShareText, resultShareText } from './share/shareText.js';
import { StorageManager } from './storage/StorageManager.js';
import { Tutorial } from './tutorial/Tutorial.js';
import { applyBoxTheme, rewardName } from './ui/BoxTheme.js';
import { Explainer } from './ui/Explainer.js';
import { HomeScreen } from './ui/HomeScreen.js';
import { Hud, pieceName } from './ui/Hud.js';
import { LevelPicker } from './ui/LevelPicker.js';
import { ProfileScreen } from './ui/ProfileScreen.js';
import { ResultsDialog } from './ui/ResultsDialog.js';

const LONGEST_FRAME = 0.05; // seconds; stops a jump after switching tabs
const TUTORIAL_SEED = 2026;
const SCREENS = ['home', 'play', 'profile'];

const newSeed = () => Math.floor(Math.random() * 0x100000000);
const today = () => dayNumber(new Date());
const capital = (text) => text[0].toUpperCase() + text.slice(1);
const days = (count) => (count === 1 ? '1 day' : `${count} days`);
const points = (count) => (count === 1 ? '1 point' : `${count.toLocaleString()} points`);
const find = (selector) => document.querySelector(selector);

const storage = new StorageManager();
const isNewPlayer = storage.isNewPlayer; // read before anything is saved
const sound = new SoundManager(storage.soundOn);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const haptics = new Haptics({ reducedMotion });
const effects = new Effects({ reducedMotion });
const hud = new Hud({ reducedMotion });
const renderer = new Renderer(find('#board'), effects, { reducedMotion });
const input = new InputManager();
const aimer = new Aimer();
const levels = new LevelPicker(find('#levels'), find('#level-summary'));
const explainer = new Explainer(find('#explainer'), (mechanic) => storage.markSeen(mechanic));
const home = new HomeScreen(find('#home'));
const profileScreen = new ProfileScreen(find('#profile'));
const results = new ResultsDialog(find('#results'));
const challengeIntro = find('#challenge-intro');
const game = new Game({ seed: newSeed() });
const session = new Session(game, storage, newSeed);
const analytics = new Analytics({
  send: createSender(),
  memory: { read: () => storage.analyticsTally, write: (tally) => { storage.analyticsTally = tally; } },
  today: today(),
});
const tutorial = new Tutorial(game, () => { storage.markSeen('tutorial'); refreshHud(); });

let screen = null;
let hint = ''; // a short message after a move that isn't allowed
let gaps = []; // free spots, shown after a tap that found no room
let earnedNow = []; // unlocks and achievements earned during this game, for the results
let beatBest = false; // whether this game has passed the level's previous best
let ownHigh = 0; // the highest score this game has itself recorded as the best
let lastResult = null; // what the results dialog last showed, for "See result"
let countedStart = false; // whether this game's first move has been counted
let pendingChallenge = null; // a friend's challenge waiting for a yes or no

// ---------- Screens ----------

function show(name) {
  screen = name;
  for (const id of SCREENS) find(`#${id}`).hidden = id !== name;
  input.active = name === 'play';
  scrollTo(0, 0);
  find(`#${name} h1`).focus({ preventScroll: true });
}

/** The streak as it stands today, with any freezes for missed days already used. */
function currentStreak() {
  const streak = settle(storage.streak, today());
  storage.streak = streak;
  return streak;
}

const unlockedLevels = (topTiers) => DIFFICULTIES.filter((level) => isUnlocked(level, topTiers));

/** The level to open Play on: the last one played, unless it is no longer unlocked. */
function playLevel() {
  return unlockedLevels(storage.topTiers).some(({ id }) => id === storage.level) ? storage.level : DIFFICULTIES[0].id;
}

function goHome() {
  results.close();
  const { nickname, avatar } = storage.profile;
  const level = playLevel();
  const saved = storage.loadGame(level);
  const daily = dailyFor(today());
  const result = storage.dailyResult(daily.day);
  const streak = currentStreak();
  home.show({
    nickname,
    avatar,
    play: saved && !saved.isOver ? `Continue ${difficulty(level).name}: ${saved.score.toLocaleString()} points so far` : `Start a game on ${difficulty(level).name}`,
    daily: `#${daily.number} on ${difficulty(daily.level).name}. ${result ? `Done: ${result.score.toLocaleString()} points.` : 'Not played yet.'} Streak: ${days(streak.current)}.`,
    profile: `${storage.achievements.length} of ${ACHIEVEMENTS.length} achievements`,
  });
  show('home');
}

function goProfile() {
  results.close();
  refreshProfile();
  show('profile');
}

function refreshProfile() {
  profileScreen.show({
    profile: storage.profile,
    highestTierFound: storage.highestTierFound,
    earnedIds: storage.achievements,
    stats: storage.stats,
    bests: Object.fromEntries(DIFFICULTIES.map(({ id }) => [id, storage.bestScore(id)])),
    classicBest: storage.classicBest,
    streak: currentStreak(),
    today: today(),
    backupCode: storage.exportBackup(),
  });
}

/** Clears everything left over from the last game before another one is shown. */
function begin(start) {
  results.close();
  effects.clear();
  renderer.reset();
  aimer.hide();
  earnedNow = [];
  beatBest = false;
  lastResult = null;
  hint = '';
  start();
  // A game being continued may already hold the best: that is its own score, not one to beat.
  ownHigh = game.score > 0 && storage.bestScore(game.level) === game.score ? game.score : 0;
  countedStart = game.turns > 0; // a game being continued was counted when it began
  show('play');
}

const goPlay = (level = playLevel()) => begin(() => session.startPlay(level));
const goDaily = () => begin(() => session.startDaily(today()));

// ---------- Records, unlocks and achievements ----------

function announce(text) {
  earnedNow.push(text);
  effects.announce(text.split(':')[0], 7, 2.4);
  sound.unlock();
}

/** Saves records, and announces any level or achievement this game has just earned. */
function keepRecords() {
  const { level } = game;
  const best = storage.bestScore(level);
  if (game.score > best) {
    if (best > ownHigh) beatBest = true; // it passed a best set by an earlier game, not just its own
    ownHigh = game.score;
    storage.setBestScore(level, game.score);
  }
  if (game.highestTier > storage.highestTierFound) storage.highestTierFound = game.highestTier;

  const before = storage.topTiers;
  if (game.highestTier > before[level]) {
    storage.setTopTier(level, game.highestTier);
    for (const { name } of unlockedLevels(storage.topTiers)) {
      if (!unlockedLevels(before).some((open) => open.name === name)) announce(`${name} unlocked: a new level`);
    }
  }

  const summary = { ...game.summary, streak: storage.streak.current, beatChallenge: game.isOver && session.challengeOutcome === 'won' };
  const earned = newlyEarned(summary, storage.achievements);
  if (!earned.length) return;
  storage.achievements = [...storage.achievements, ...earned.map(({ id }) => id)];
  for (const achievement of earned) announce(`${achievement.name}: you unlocked the ${rewardName(achievement)}`);
}

/** Undo can rescue a lost game in ordinary play, but not change a daily or challenge result once it is in. */
function canUndo() {
  return game.canUndo && !(game.isOver && session.mode !== Mode.PLAY);
}

function refreshHud() {
  keepRecords();
  hud.update(game, {
    // Storage may be blocked, so never show less than this game's own values.
    bestScore: Math.max(storage.bestScore(game.level), game.score),
    classicBest: storage.classicBest,
    highestTierFound: Math.max(storage.highestTierFound, game.highestTier),
    soundOn: sound.enabled,
    modeLabel: session.label,
    canRestart: session.canRestart,
    canUndo: canUndo(),
    canChooseLevel: session.mode === Mode.PLAY,
    tutorial,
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

// ---------- The end of a game ----------

/** Counts a finished game once, however many times the page is reloaded, then shows the result. */
function finishGame() {
  sound.gameOver();
  haptics.gameOver();
  const wasScoredDaily = session.isScoredDaily;
  let earnedFreeze = false;
  if (storage.markFinished(session.gameId)) {
    analytics.gameFinished({ scoredDaily: wasScoredDaily });
    const stats = storage.stats;
    stats.games++;
    stats.bestCombo = Math.max(stats.bestCombo, game.bestCombo);
    if (session.challengeOutcome === 'won') stats.challengesWon++;
    if (wasScoredDaily) {
      const before = storage.streak;
      const after = complete(before, session.daily.day);
      earnedFreeze = after.freezes > settle(before, session.daily.day).freezes;
      storage.streak = after;
      storage.setDailyResult(session.daily.day, { score: game.score, highestTier: game.highestTier });
      stats.dailies++;
    }
    storage.stats = stats;
  }
  if (wasScoredDaily) session.finishScoredDaily();
  keepRecords(); // the streak and a challenge win can earn achievements too
  lastResult = describeResult(wasScoredDaily, earnedFreeze);
  storage.markSeen('setup'); // the profile set-up is offered once, with this first result
  results.show(lastResult);
  refreshHud();
}

function describeResult(wasScoredDaily, earnedFreeze) {
  const score = game.score.toLocaleString();
  let versus = null;
  if (session.mode === Mode.CHALLENGE) {
    const friend = session.challenge.nickname || 'Your friend';
    const theirs = session.challenge.score.toLocaleString();
    versus = {
      won: `You win! Your ${score} beats ${friend}'s ${theirs}.`,
      lost: `${friend} wins this one: ${theirs} to your ${score}.`,
      tied: `A tie with ${friend} at ${score}.`,
    }[session.challengeOutcome];
  }
  let daily = null;
  if (session.mode === Mode.DAILY) {
    const scored = storage.dailyResult(session.daily.day);
    daily = wasScoredDaily
      ? `Daily #${session.daily.number} finished. Streak: ${days(storage.streak.current)}.${earnedFreeze ? ' You earned a streak freeze.' : ''}`
      : `Practice game. Your scored result today is ${points(scored.score)}.`;
  }
  return {
    title: 'The box is full',
    summary: `${points(game.score)} on ${game.rules.name}. Biggest cat: ${CAT_NAMES[game.highestTier]}.${beatBest ? ' A new best!' : ''}`,
    versus,
    daily,
    earned: [...earnedNow],
    again: { [Mode.PLAY]: 'Play again', [Mode.DAILY]: 'Practise this board', [Mode.CHALLENGE]: 'Try again' }[session.mode],
    // Offered once, after the first game anyone finishes here.
    setup: storage.hasSeen('setup') ? null : { profile: storage.profile, highestTierFound: storage.highestTierFound, earnedIds: storage.achievements },
  };
}

/** A link that opens this same board, with the score to beat. For a daily that is the scored result. */
function challengeLink() {
  const scored = session.mode === Mode.DAILY ? storage.dailyResult(session.daily.day) : null;
  const code = encodeChallenge({ level: game.level, seed: game.seed, score: scored?.score ?? game.score, nickname: storage.profile.nickname });
  return `${location.origin}${location.pathname}#${code}`;
}

function shareText() {
  const link = challengeLink();
  const scored = session.mode === Mode.DAILY ? storage.dailyResult(session.daily.day) : null;
  if (!scored) return resultShareText({ levelName: game.rules.name, score: game.score, highestTier: game.highestTier, link });
  return dailyShareText({ number: session.daily.number, levelName: game.rules.name, score: scored.score, highestTier: scored.highestTier, streak: storage.streak.current, link });
}

async function copy(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    results.note(done);
  } catch {
    results.note(`Copying was blocked, so here it is to copy by hand: ${text}`);
  }
}

// ---------- Challenge links ----------

/** Reads a challenge from the address, which anyone could have written, and removes it from the address bar. */
function readChallengeFromAddress() {
  if (location.hash.length < 2) return null;
  const challenge = decodeChallenge(location.hash.slice(1));
  history.replaceState(null, '', location.pathname + location.search);
  return challenge;
}

function offerChallenge(challenge) {
  analytics.challengeOpened();
  pendingChallenge = challenge;
  const friend = challenge.nickname || 'A friend';
  // textContent, never innerHTML: the nickname came from a link.
  find('#challenge-text').textContent = `${friend} scored ${points(challenge.score)} on ${difficulty(challenge.level).name}. `
    + 'You get the same board and the same cats in the same order. Can you beat it?';
  results.close();
  if (!challengeIntro.open) challengeIntro.showModal();
}

function startFirstGame() {
  begin(() => session.startPlay(DIFFICULTIES[0].id, TUTORIAL_SEED));
  tutorial.start();
  refreshHud();
}

// ---------- Playing ----------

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
  if (tutorial.active) return tutorial.message;
  if (game.placement) return `${capital(name)} is ready. Now tip the box.`;
  if (!ghost) return `Tap a gap to place ${name}.`;
  const where = aimer.byKeyboard ? ` ${aimer.describe()}.` : '';
  return ghost.fits ? `${capital(name)} fits here.${where}` : `No room here for ${name}.${where}`;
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

const BLOCKED_HINTS = {
  'place-first': (name) => `Place ${name} in a gap first.`,
  'no-room': (name) => `No room there. The dots show where ${name} fits.`,
  taped: () => 'That flap is taped shut. Tip another way.',
};

game
  .on('change', () => { hint = ''; gaps = []; refreshHud(); })
  .on('turnEnd', () => session.save())
  .on('place', () => { sound.place(); haptics.place(); })
  .on('blocked', (reason) => {
    hint = BLOCKED_HINTS[reason](pieceName(game.nextPiece));
    if (reason === 'no-room') gaps = game.freeSpots();
    sound.refuse();
    haptics.refuse();
    hud.refuse();
  })
  .on('tip', (direction) => {
    if (!countedStart) analytics.gameStarted(); // the first move made in this game
    countedStart = true;
    aimer.hide();
    sound.tip();
    hud.nudgeBox(direction, 9);
  })
  .on('merge', (merge) => {
    sound.mew(merge.tier + 1, merge.multiplier);
    haptics.merge(merge.multiplier);
    effects.celebrate(merge);
    if (merge.multiplier >= 3) hud.nudgeBox(game.box.direction, 3 + 2 * merge.multiplier); // big combos rock the box
  })
  .on('clear', (clear) => { sound.sweep(); effects.puff(clear); })
  .on('hairball', (spot) => { sound.grumble(); effects.puff(spot); })
  .on('tape', () => sound.tape())
  .on('over', finishGame);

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
  .on('nextGap', () => {
    if (!game.canPlace || explainer.isOpen) return;
    game.unplace();
    hint = '';
    aimer.jumpToNext(game.freeSpots());
  })
  .on('confirm', () => { if (aimer.active && !game.placement) place(aimer); })
  .on('cancel', () => game.unplace())
  .on('undo', () => { if (canUndo()) { renderer.reset(); game.undo(); } })
  .on('restart', () => { if (session.canRestart) begin(() => session.restart()); })
  .on('toggleSound', () => {
    sound.enabled = storage.soundOn = !sound.enabled;
    sound.wake();
    sound.mew(1);
    refreshHud();
  })
  .on('skipTutorial', () => tutorial.skip())
  .on('goHome', goHome)
  .on('goPlay', () => goPlay())
  .on('goDaily', goDaily)
  .on('goProfile', goProfile)
  .on('showResults', () => { if (lastResult) results.show(lastResult); })
  .on('closeResults', () => results.close())
  .on('challenge', () => { analytics.challengeCopied(); copy(challengeLink(), 'Challenge link copied. Send it to a friend.'); })
  .on('share', () => copy(shareText(), 'Result copied, with a link to the same board.'))
  .on('acceptChallenge', () => {
    challengeIntro.close();
    const challenge = pendingChallenge;
    pendingChallenge = null;
    begin(() => session.startChallenge(challenge));
  })
  .on('declineChallenge', () => {
    challengeIntro.close();
    pendingChallenge = null;
    if (screen === null) startFirstGame();
  });

levels.on('choose', (level) => { if (level !== game.level) goPlay(level); });

function saveProfile(profile) {
  storage.profile = profile;
  applyBoxTheme(profile);
}
profileScreen.editor.on('change', saveProfile);
results.editor.on('change', saveProfile);
profileScreen.on('restore', (code) => {
  if (!storage.importBackup(code)) {
    profileScreen.note('That is not a valid backup code. Nothing was changed.');
    return;
  }
  applyBoxTheme(storage.profile);
  sound.enabled = storage.soundOn;
  refreshProfile();
  profileScreen.note('Progress restored from the backup code.');
});

addEventListener('hashchange', () => {
  const challenge = readChallengeFromAddress();
  if (challenge) offerChallenge(challenge);
});

// ---------- Start ----------

applyBoxTheme(storage.profile);
analytics.visit();
const arrivingChallenge = readChallengeFromAddress();
if (arrivingChallenge) {
  // A returning player sees the offer over the home screen. A new player decides first, then gets a first game.
  if (!isNewPlayer) goHome();
  offerChallenge(arrivingChallenge);
} else if (isNewPlayer) {
  startFirstGame(); // straight into a game, with a tutorial that can be skipped
} else {
  goHome();
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(LONGEST_FRAME, Math.max(0, now - lastTime) / 1000);
  lastTime = now;
  if (screen === 'play') {
    game.update(dt);
    effects.update(dt);
    const ghost = currentGhost();
    hud.setStatus(statusFor(ghost));
    renderer.draw(game.box, now / 1000, ghost, gaps, tutorial.active ? tutorial.target : null);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
