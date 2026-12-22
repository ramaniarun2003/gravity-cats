# Gravity Cats

**[Play it here](https://ramaniarun2003.github.io/gravity-cats/)**

Place the next cat in a gap, tip the cardboard box, and merge matching cats into bigger ones. Several merges in one tip multiply the score. The game ends when the next cat fits nowhere.

There are five levels. Hard adds hairballs, Advanced tapes one flap shut, and Extreme adds grumpy cats on a countdown. Advanced unlocks by making a Tiger on Hard, and Extreme by making a Duchess on Advanced.

Plain JavaScript modules, with no dependencies and no build step.

## Run it

```sh
npm start          # local server
npm test           # rules and physics tests
npm run simulate   # bots play the game, to check balance: npm run simulate -- 30 all
npm run record     # re-record the reference games, only after changing physics on purpose
```

Opening `index.html` directly won't work, because browsers block modules on `file://` pages. Use the local server.

## Structure

```
index.html
style/
  main.css               imports the three below
  base.css               colours, type, buttons, page layout
  game.css               box, flaps, canvas, game over panel
  hud.css                title, scores, controls, cat shelf
js/
  main.js                creates everything and wires it together
  config.js              numbers shared by every level: physics, timing, scoring
  config/difficulties.js the five levels: cat sizes, undos, preview, hairballs, tape, grumpy cats
  core/Direction.js      the four tip directions
  core/Emitter.js        small event emitter
  core/Random.js         seeded random numbers that can be saved and restored
  game/Game.js           rules: placing, tipping, combos, tape, undo, game over
  game/Box.js            physics, merging, hairballs, finding gaps
  game/Cat.js            one cat or hairball: position, speed and size
  game/replay.js         plays a recorded game again from its seed and moves
  input/InputManager.js  keys, taps, swipes and buttons
  input/Aimer.js         where the player is pointing the next cat
  render/Renderer.js     draws each frame
  render/CatPainter.js   draws a cat
  render/HairballPainter.js  draws a hairball
  render/PiecePainter.js draws whichever it is, with a grumpy cat's countdown
  render/coats.js        colours and markings for each cat
  render/Effects.js      puffs and score pop-ups
  ui/Hud.js              scores, buttons, game over panel
  ui/CatShelf.js         collection of cats found
  ui/LevelPicker.js      level buttons, with locked levels
  ui/Explainer.js        explains a new mechanic the first time it appears
  audio/SoundManager.js  synthesised sounds
  storage/StorageManager.js  saves in the browser
tests/                   Node tests for Box, Game and replays
tools/                   balance simulation, bots and replay recording
```

`game/` has no browser code. It announces what happened through events, and `main.js` passes those to sound, effects and the page.

## Same seed, same game

A game is fully described by its seed and its list of moves (`[x, y, direction]`), so it can be replayed exactly on another device. To keep that true:

- All chance comes from one seeded generator in `core/Random.js`. Its state is part of every undo snapshot, so undo can't reroll cats.
- Physics in `game/` uses only `+ - * /` and `Math.sqrt`. `Math.hypot`, `Math.pow`, `**` and trigonometry can differ between browsers, so they are kept out.
- Cats are placed on a 0.5 unit grid, and the box is frozen once every cat has landed, so waiting or a slow frame rate changes nothing.

`tests/replay.test.js` replays recorded games from `tests/recordings.json` and expects the same result to the last digit. Open `tools/replay-check.html` on any device to run the same check there.

## Balance

`npm run simulate -- 30 all` plays 30 games per bot on each level. The random bot places and tips at random. The look-ahead bot tries moves on a copy of the game and never sees a piece the preview doesn't show. Results with the current numbers:

| Level | Random: score / turns | Look-ahead: score / turns | Ratio | Look-ahead made a Tiger | Look-ahead made a Duchess |
|---|---|---|---|---|---|
| Beginner | 7,292 / 221 | 15,672 / 348 | 2.15 | 100% | 93% |
| Medium | 6,140 / 186 | 11,316 / 283 | 1.84 | 100% | 53% |
| Hard | 6,532 / 185 | 7,448 / 213 | 1.14 | 100% | 23% |
| Advanced | 5,160 / 176 | 7,528 / 218 | 1.46 | 100% | 10% |
| Extreme | 5,104 / 179 | 7,648 / 210 | 1.50 | 100% | 0% |

The targets were a ratio of at least 2 on every level and look-ahead games that get shorter with each level. Only Beginner meets the first, and Hard to Advanced misses the second. Bigger cats shorten games but also shrink the gap between the bots, and this bot handles hairballs poorly.

## Common changes

- **Difficulty:** edit `config/difficulties.js`, then `npm run simulate -- 30 all`, `npm run record`, and update the table above.
- **A new cat:** add a name to `CAT_NAMES` in `config.js` and a matching coat in `coats.js`.

## Rights

Copyright, all rights reserved. No open source licence is granted.
