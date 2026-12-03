import { Chess } from "chess.js";

function hasMateInOne(chess: Chess): boolean {
  if (chess.isGameOver()) return false;
  for (const move of chess.moves({ verbose: true })) {
    chess.move(move);
    const mate = chess.isCheckmate();
    chess.undo();
    if (mate) return true;
  }
  return false;
}

/**
 * True when the side that just moved has a forced mate in one against every
 * legal reply. Used to check a first move in a mate-in-two puzzle.
 */
export function forcesMateInOne(fen: string): boolean {
  const chess = new Chess(fen);
  if (chess.isGameOver()) return false;

  const replies = chess.moves({ verbose: true });
  if (!replies.length) return false;

  for (const reply of replies) {
    chess.move(reply);
    const stillMates = !chess.isGameOver() && hasMateInOne(chess);
    chess.undo();
    if (!stillMates) return false;
  }
  return true;
}
