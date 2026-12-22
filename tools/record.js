// Records finished games into tests/recordings.json. The replay test plays them again and
// expects the same result to the last digit, in Node and in the browser (tools/replay-check.html).
// Run this only when the physics is changed on purpose: npm run record
import { writeFileSync } from 'node:fs';
import { playRecordedGame, summarise } from './recorder.js';

const recordings = [11, 12, 13, 14].map((seed) => summarise(playRecordedGame(seed, { undoEvery: seed % 2 ? 0 : 13 })));
writeFileSync(new URL('../tests/recordings.json', import.meta.url), JSON.stringify(recordings) + '\n');
for (const { seed, moves, score } of recordings) console.log(`seed ${seed}: ${moves.length} moves, score ${score}`);
