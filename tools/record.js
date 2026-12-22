// Records finished games into tests/recordings.json. The replay test plays them again and
// expects the same result to the last digit, in Node and in the browser (tools/replay-check.html).
// Run this only when the physics or a level is changed on purpose: npm run record
import { writeFileSync } from 'node:fs';
import { DIFFICULTIES } from '../js/config/difficulties.js';
import { playRecordedGame, summarise } from './recorder.js';

// One game per level, plus a second Beginner game with undos.
const recordings = DIFFICULTIES.map(({ id }, index) => summarise(playRecordedGame(11 + index, { level: id })));
recordings.push(summarise(playRecordedGame(21, { level: 'beginner', undoEvery: 13 })));
writeFileSync(new URL('../tests/recordings.json', import.meta.url), JSON.stringify(recordings) + '\n');
for (const { level, seed, moves, score } of recordings) console.log(`${level}, seed ${seed}: ${moves.length} moves, score ${score}`);
