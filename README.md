# Gravity Cats

**[Play it here](https://ramaniarun2003.github.io/gravity-cats/)**

Tip a cardboard box, let the cats tumble, and merge matching ones into bigger cats. The game ends when no new cat fits.

Plain JavaScript modules, with no dependencies and no build step.

## Run it

```sh
npm start          # local server
npm test           # rules and physics tests
npm run simulate   # bots play the game, to check balance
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
  game/Game.js           rules: turns, score, undo, game over
  game/Box.js            physics, merging, finding room for new cats
  game/Cat.js            one cat's position, speed and size
  input/InputManager.js  keys, swipes and buttons
  render/Renderer.js     draws each frame
  render/CatPainter.js   draws a cat
  render/coats.js        colours and markings for each cat
  render/Effects.js      puffs and score pop-ups
  ui/Hud.js              scores, buttons, game over panel
  ui/CatShelf.js         collection of cats found
  audio/SoundManager.js  synthesised sounds
  storage/StorageManager.js  saves in the browser
tests/                   Node tests for Box and Game
tools/                   balance simulation
```

`game/` has no browser code. It announces what happened through events, and `main.js` passes those to sound, effects and the page.

## Common changes

- **Difficulty:** `SMALLEST_RADIUS`, `RADIUS_GROWTH` and `SPAWN_CHANCES` in `config.js`, then `npm run simulate`.
- **A new cat:** add a name to `CAT_NAMES` in `config.js` and a matching coat in `coats.js`.

## Rights

Copyright, all rights reserved. No open source licence is granted.
