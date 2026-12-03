import { PIECE_VALUES } from "../engine/evaluate";
import { playMove, type Color, type GameState } from "./chess";

const TACTIC_GAIN = 200;

export function materialEdge(game: GameState): number {
  let white = 0;
  let black = 0;
  for (const piece of game.pieces) {
    if (piece.color === "w") white += PIECE_VALUES[piece.type];
    else black += PIECE_VALUES[piece.type];
  }
  return white - black;
}

/**
 * Accept an unscripted tactic move when it wins material outright: the gain
 * survives every legal reply and does not walk into an immediate mate.
 */
export function isFreeMaterialWin(
  before: GameState,
  after: GameState,
  color: Color,
): boolean {
  const captured = after.moves[after.moves.length - 1]?.captured;
  if (!captured) return false;

  const sign = color === "w" ? 1 : -1;
  const gain = sign * (materialEdge(after) - materialEdge(before));
  if (gain < TACTIC_GAIN) return false;

  const replies = after.chess.moves({ verbose: true });
  if (!replies.length) return after.chess.isCheckmate();

  return replies.every((reply) => {
    const replyState = playMove(after, {
      from: reply.from,
      to: reply.to,
      promotion: reply.promotion,
    });
    if (!replyState || replyState.chess.isCheckmate()) return false;
    return sign * (materialEdge(replyState) - materialEdge(before)) >= TACTIC_GAIN;
  });
}
