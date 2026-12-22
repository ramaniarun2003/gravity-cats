import { Game } from './Game.js';

/** Plays a recorded game again from its seed. The result should match the original exactly. */
export function replay({ seed, moves }) {
  const game = new Game({ seed });
  for (const move of moves) {
    if (!game.play(move)) throw new Error(`Move ${game.moves.length + 1} could not be replayed`);
  }
  return game;
}
