# Gravity Cats

**[Play it here](https://ramaniarun2003.github.io/gravity-cats/)**

Place the next cat in a gap, tip the cardboard box, and merge matching cats into bigger ones. Several merges in one tip multiply the score. The game ends when the next cat fits nowhere.

There are five levels. Hard adds hairballs, Advanced tapes one flap shut, and Extreme adds grumpy cats on a countdown. Advanced unlocks by making a Tiger on Hard, and Extreme by making a Duchess on Advanced.

Around the game there is a home screen, a daily challenge with a streak, challenge links to send to friends, a profile with stats and 12 achievements that unlock box colours and patterns, and a short tutorial for new players. There is no backend and there are no accounts: everything is saved in the player's browser, with a backup code to move it.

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
manifest.webmanifest       name, colours and icons for installing as an app
assets/                    app icons and the link preview image
style/
  main.css                 imports the four below
  base.css                 colours, type, buttons, page layout
  game.css                 box, flaps, tape, canvas, lesson panel
  hud.css                  title, scores, coming cats, controls, cat shelf
  screens.css              home, profile, calendar, dialogs
js/
  main.js                  creates everything and wires it together
  config.js                numbers shared by every level: physics, timing, scoring
  config/difficulties.js   the five levels: cat sizes, undos, preview, hairballs, tape, grumpy cats
  config/daily.js          the daily's start date, weekday levels and streak freezes
  config/achievements.js   the 12 achievements and what each unlocks
  config/themes.js         box colours and patterns
  config/analytics.js      which analytics provider, and the eight event names
  core/Direction.js        the four tip directions
  core/Emitter.js          small event emitter
  core/Random.js           seeded random numbers that can be saved and restored
  core/days.js             calendar days as whole numbers
  core/text.js             cleans nicknames
  game/Game.js             rules: placing, tipping, combos, tape, undo, game over
  game/Box.js              physics, merging, hairballs, finding gaps
  game/Cat.js              one cat or hairball: position, speed and size
  game/replay.js           plays a recorded game again from its seed and moves
  session/Session.js       which kind of game is on (play, daily, challenge) and where it is saved
  daily/daily.js           the level and seed for a date
  daily/streak.js          streak, freezes and the calendar's history
  share/challengeCode.js   writes and reads challenge links
  share/shareText.js       the text copied after a game
  tutorial/Tutorial.js     the guided first three turns
  input/InputManager.js    keys, taps, swipes and buttons
  input/Aimer.js           where the player is pointing the next cat
  render/Renderer.js       draws each frame, with squash and stretch
  render/CatPainter.js     draws a cat
  render/HairballPainter.js  draws a hairball
  render/PiecePainter.js   draws whichever it is, with a grumpy cat's countdown
  render/coats.js          colours and markings for each cat
  render/Effects.js        puffs, rings, score pop-ups and banners
  feedback/Haptics.js      vibration on phones
  analytics/Analytics.js   decides when to count one of the eight events
  analytics/sender.js      delivers a count to the chosen provider
  audio/SoundManager.js    synthesised sounds
  storage/StorageManager.js  everything saved in the browser
  storage/backup.js        packs progress into a backup code and checks one on the way in
  ui/Hud.js                scores, coming cats, hints, buttons and tape on the game screen
  ui/HomeScreen.js         Play, Daily, Profile
  ui/ProfileScreen.js      stats, streak, achievements, backup
  ui/ProfileEditor.js      nickname, avatar, box colour and pattern
  ui/ResultsDialog.js      the result of a game and what to do next
  ui/Calendar.js           a month of the streak
  ui/BoxTheme.js           applies the chosen box colour and pattern
  ui/LevelPicker.js        level buttons, with locked levels
  ui/Explainer.js          explains a new mechanic the first time it appears
  ui/CatShelf.js           collection of cats found
  ui/icons.js              small SVG icons and an element helper
tests/                     Node tests for the rules, replays, daily, streak, links and backups
tools/                     balance simulation, bots, replay recording, and the page that draws the icons
```

`game/` has no browser code. It announces what happened through events, and `main.js` passes those to sound, effects and the page.

## Same seed, same game

A game is fully described by its seed and its list of moves (`[x, y, direction]`), so it can be replayed exactly on another device. To keep that true:

- All chance comes from one seeded generator in `core/Random.js`. Its state is part of every undo snapshot, so undo can't reroll cats.
- Physics in `game/` uses only `+ - * /` and `Math.sqrt`. `Math.hypot`, `Math.pow`, `**` and trigonometry can differ between browsers, so they are kept out.
- Cats are placed on a 0.5 unit grid, and the box is frozen once every cat has landed, so waiting or a slow frame rate changes nothing.

`tests/replay.test.js` replays recorded games from `tests/recordings.json` and expects the same result to the last digit. Open `tools/replay-check.html` on any device to run the same check there.

## Saved data and links

- **Where progress lives:** in `localStorage` under keys starting `gcats-`, in the player's browser only. Nothing is sent to a server. The profile screen says so and offers a backup code.
- **Old saves:** games and the best score from before levels existed still load. The old best is shown as "Classic best".
- **The daily:** the level and seed come from the player's local date, so everyone gets the same board on the same date. The first game finished that day is the scored one; later games are practice.
- **Streak:** finishing the daily extends it. Every 7 days earns a freeze (2 held at most), used automatically on a missed day.
- **Challenge links:** the level, seed, score and nickname go in the URL hash, as lowercase letters, digits and hyphens only, for example `#c1-0-1ka-5go-n5a6f`. A link is untrusted input: `share/challengeCode.js` rejects anything malformed or out of range, the nickname is cleaned, and it is only ever put on the page with `textContent`. Backup codes are checked the same way.

## Accessibility

- **Keyboard:** the whole game can be played without a pointer. Arrows aim, G jumps to the next free gap, Enter places, arrows tip, Escape picks the cat back up, U undoes. Home, Profile and the dialogs work with Tab, Enter and Space, and dialogs keep focus inside them.
- **Screen readers:** the hint line is a live region, and names the part of the box being aimed at. The canvas has a label listing what is in the box. Every button and group has a name.
- **Not by colour alone:** "no room" is a cross as well as red, the taped flap is patterned, the current level is underlined, the side the box leans to has a dark bar, countdowns are numbers, and calendar days use a tick or a snowflake.
- **Contrast:** body text is 5.3:1 on the light theme and 15.7:1 on the dark theme. The automated checker (axe-core) reports no contrast failures on any screen.
- **Reduced motion:** with the system setting on there is no squash and stretch, box shake, puffs or vibration.

## Measurements

Taken in Chrome on a Mac, phone-sized window (390 px wide at 3x pixels), with the CPU throttled 4x.

| What | Result |
|---|---|
| Late-game boxes from real games (12 to 16 pieces), while tumbling | 60 fps, no slow frames, about 2 ms of work per frame |
| Stress: 35 pieces packed in, merging in chains | 58 to 59 fps, 3 to 6 slow frames in 250 |
| First load for a new player, uncompressed | 228 KB in 56 requests, of which 51 KB is Google Fonts |

GitHub Pages compresses text, so the real download is smaller than the figure above.

## Analytics

Counting is done with [GoatCounter](https://www.goatcounter.com), which uses no cookies and stores nothing in the browser. It is switched off until a site code is set:

1. Create a free GoatCounter account and pick a code, which becomes `https://CODE.goatcounter.com`.
2. Put that code in `site` in `js/config/analytics.js`.

Exactly eight things are counted, each as a fixed name with nothing attached: visits, first game started, first game finished, second game started, daily finished, challenge link copied, challenge link opened, and returned on a later day. Nicknames, scores, seeds and the contents of challenge links are never sent; `analytics/Analytics.js` refuses any name outside that list, and a test checks it. To tell a first game from a second, a small tally is kept in the player's own browser and stays there.

Nothing is counted on `localhost`, or for a browser with Do Not Track or Global Privacy Control switched on. Set `provider` to `null` to remove counting altogether. An adapter for Umami Cloud is also in `analytics/sender.js`.

## Icons and preview image

`tools/make-images.html` draws the app icons and the link preview with the game's own cat painter. Open it on the local server and save each canvas into `assets/` under the name shown.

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
- **An achievement or box style:** add it to `config/achievements.js` and `config/themes.js`. A test checks that every locked style can be earned.
- **The daily rotation:** `DAILY_LEVELS` in `config/daily.js`.

## Rights

Copyright, all rights reserved. No open source licence is granted.
