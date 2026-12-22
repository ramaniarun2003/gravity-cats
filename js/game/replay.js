import { Game } from './Game.js';

/** Plays a recorded game again from its level, seed and moves. The result should match the original exactly. */
export function replay({ seed, level, moves }) {
  const game = new Game({ seed, level });
  for (const move of moves) {
    if (!game.play(move)) throw new Error(`Move ${game.moves.length + 1} could not be replayed`);
  }
  return game;
}
