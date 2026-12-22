# Gravity Cats

**[Play it here](https://ramaniarun2003.github.io/gravity-cats/)**

Place the next cat in a gap, tip the cardboard box, and merge matching cats into bigger ones. Several merges in one tip multiply the score. The game ends when the next cat fits nowhere.

Plain JavaScript modules, with no dependencies and no build step.

## Run it

```sh
npm start          # local server
npm test           # rules and physics tests
npm run simulate   # bots play the game, to check balance (add a number of games)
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
  config.js              all difficulty and physics numbers
  core/Direction.js      the four tip directions
  core/Emitter.js        small event emitter
  core/Random.js         seeded random numbers that can be saved and restored
  game/Game.js           rules: placing, tipping, combos, undo, game over
  game/Box.js            physics, merging, finding gaps for new cats
  game/Cat.js            one cat's position, speed and size
  game/replay.js         plays a recorded game again from its seed and moves
  input/InputManager.js  keys, taps, swipes and buttons
  input/Aimer.js         where the player is pointing the next cat
  render/Renderer.js     draws each frame
  render/CatPainter.js   draws a cat
  render/coats.js        colours and markings for each cat
  render/Effects.js      puffs and score pop-ups
  ui/Hud.js              scores, buttons, game over panel
  ui/CatShelf.js         collection of cats found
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

## Common changes

- **Difficulty:** `SMALLEST_RADIUS`, `RADIUS_GROWTH` and `SPAWN_CHANCES` in `config.js`, then `npm run simulate` and `npm run record`.
- **A new cat:** add a name to `CAT_NAMES` in `config.js` and a matching coat in `coats.js`.

## Rights

Copyright, all rights reserved. No open source licence is granted.
